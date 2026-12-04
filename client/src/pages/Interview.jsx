import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import api from "../api";
import { useAuth } from "../context/AuthContext";
import InterviewerAvatar from "../components/InterviewerAvatar";
import useSpeechSynthesis from "../hooks/useSpeechSynthesis";
import useSpeechRecognition from "../hooks/useSpeechRecognition";

const INTERVIEWER_NAME = "Aura";
const TIME_LIMIT = 30 * 60; // seconds (a soft limit, it only turns amber)
const SILENCE_MS = 4000; // silence before your answer is sent automatically
const THINKING_LINES = [
  "Reading your answer...",
  "Thinking about what to ask next...",
  "Preparing my next question...",
];

const closingLine = (name) =>
  `Thank you${name ? ", " + name : ""}. That completes our interview. Let me put together your feedback.`;

const fmt = (s) =>
  `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

export default function Interview() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const firstName = user?.name?.split(" ")[0] || "";
  const closing = closingLine(firstName);

  const [interview, setInterview] = useState(null);
  const [turns, setTurns] = useState([]);
  const [answer, setAnswer] = useState("");
  const [sending, setSending] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const [started, setStarted] = useState(false);
  const [muted, setMuted] = useState(false);
  const [voiceMode, setVoiceMode] = useState(true);
  const [elapsed, setElapsed] = useState(0);
  const [thinkingIdx, setThinkingIdx] = useState(0);

  const textareaRef = useRef(null);
  const sendRef = useRef(null);
  const voiceModeRef = useRef(voiceMode);
  const mutedRef = useRef(muted);
  voiceModeRef.current = voiceMode;
  mutedRef.current = muted;

  const { speaking, speak, stop: stopSpeaking } = useSpeechSynthesis();
  const {
    supported: micSupported,
    listening,
    error: micError,
    start: startMic,
    stop: stopMic,
    abort: abortMic,
    getTiming,
    resetTiming,
  } = useSpeechRecognition({
    onText: setAnswer,
    onSilence: () => {
      if (voiceModeRef.current) sendRef.current?.();
    },
    silenceMs: SILENCE_MS,
  });

  // Load the interview (refresh-safe: resumes where you left off)
  useEffect(() => {
    api
      .get(`/interview/${id}`)
      .then(({ data }) => {
        if (data.status === "completed") {
          navigate(`/scorecard/${id}`, { replace: true });
          return;
        }
        setInterview(data);
        setTurns(data.turns);
        if (data.turns.length && data.turns.every((t) => t.answer)) setDone(true);
      })
      .catch((err) =>
        setError(err.response?.data?.message || "Could not load interview")
      );
  }, [id, navigate]);

  // No voice support in this browser: typing only
  useEffect(() => {
    if (!micSupported) setVoiceMode(false);
  }, [micSupported]);

  // Session timer
  useEffect(() => {
    if (!started || done) return;
    const t = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [started, done]);

  // Rotating "thinking" messages while Ollama works
  useEffect(() => {
    if (!sending) return;
    const t = setInterval(
      () => setThinkingIdx((i) => (i + 1) % THINKING_LINES.length),
      2500
    );
    return () => clearInterval(t);
  }, [sending]);

  // What the interviewer is currently saying / asking
  const lastTurn = turns[turns.length - 1];
  const waiting = !done && lastTurn && !lastTurn.answer;
  const currentQuestion = waiting ? lastTurn.question : "";
  const currentReaction = waiting ? lastTurn.reaction || "" : "";
  const currentSpoken = currentQuestion
    ? [currentReaction, currentQuestion].filter(Boolean).join(" ")
    : "";
  const stageLabel = done ? "Wrap-up" : lastTurn?.stage;

  // New question: the AI speaks it, then your mic opens by itself
  useEffect(() => {
    if (!started || !currentSpoken) return;
    abortMic();
    const openMic = () => {
      if (voiceModeRef.current) startMic("");
    };
    if (mutedRef.current) openMic();
    else speak(currentSpoken, openMic);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [started, currentSpoken]);

  // Interview finished: the AI says goodbye
  useEffect(() => {
    if (!started || !done) return;
    abortMic();
    if (!mutedRef.current) speak(closing);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [started, done]);

  const handleSend = async () => {
    const text = answer.trim();
    if (!text || sending) return;
    abortMic();
    stopSpeaking();
    setError("");
    setThinkingIdx(0);

    // How long you spoke (for the pace analytics)
    const timing = getTiming();
    const speechSeconds = timing.start
      ? Math.round((timing.end - timing.start) / 1000)
      : 0;
    const inputMode = timing.start ? "voice" : "typed";
    resetTiming();
    setSending(true);

    // Lock in the answer on screen right away
    setTurns((prev) =>
      prev.map((t, i) => (i === prev.length - 1 ? { ...t, answer: text } : t))
    );
    setAnswer("");

    try {
        const { data } = await api.post(`/interview/${id}/answer`, {
        answer: text,
        speechSeconds,
        inputMode,
      });
      setTurns((prev) => {
        const updated = [...prev];
        const last = updated.length - 1;
        updated[last] = { ...updated[last], score: data.score, note: data.note };
        if (!data.done) {
          updated.push({
            question: data.question,
            reaction: data.reaction,
            stage: data.stage,
            isFollowUp: data.isFollowUp,
            answer: "",
          });
        }
        return updated;
      });
      if (data.done) setDone(true);
    } catch (err) {
      // Undo so you can try again
      setTurns((prev) =>
        prev.map((t, i) => (i === prev.length - 1 ? { ...t, answer: "" } : t))
      );
      setAnswer(text);
      setError(err.response?.data?.message || "Something went wrong. Try again.");
    } finally {
      setSending(false);
    }
  };
  sendRef.current = handleSend;

  const handleFinish = async () => {
    setError("");
    setFinishing(true);
    stopSpeaking();
    abortMic();
    try {
      await api.post(`/interview/${id}/finish`);
      navigate(`/scorecard/${id}`);
    } catch (err) {
      setError(err.response?.data?.message || "Could not generate scorecard");
      setFinishing(false);
    }
  };

  const handleEnd = async () => {
    if (
      !window.confirm(
        "End the session now? Your scorecard will use the questions you've answered so far."
      )
    )
      return;
    stopSpeaking();
    abortMic();
    if (!turns.some((t) => t.answer)) {
      navigate("/");
      return;
    }
    await handleFinish();
  };

  const handleMic = () => {
    if (sending || done) return;
    if (listening) {
      stopMic();
      return;
    }
    stopSpeaking(); // you can interrupt the interviewer
    startMic(answer);
  };

  const toggleMute = () => {
    if (!muted) {
      stopSpeaking();
      if (voiceMode && !done && !sending) startMic(answer);
    }
    setMuted(!muted);
  };

  const toggleMode = () => {
    if (voiceMode) {
      setVoiceMode(false);
      abortMic();
      textareaRef.current?.focus();
    } else {
      setVoiceMode(true);
      if (!speaking && !sending && !done) startMic(answer);
    }
  };

  const replay = () => {
    if (!currentSpoken || sending) return;
    abortMic();
    speak(currentSpoken, () => {
      if (voiceModeRef.current) startMic(answer);
    });
  };

  // ---------- Screens ----------

  if (!interview) {
    return (
      <p className="p-10 text-center text-slate-400">
        {error || "Loading interview..."}
      </p>
    );
  }

  const title = `${interview.level} ${interview.role} Interview`;

  // Pre-join screen (the click also lets the browser play audio)
  if (!started) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-900 px-4">
        <div className="w-full max-w-lg rounded-2xl bg-slate-800 p-8 text-center">
          <InterviewerAvatar phase="idle" />
          <h2 className="mt-2 text-2xl font-bold text-white">Ready to begin?</h2>
          <p className="mt-1 text-slate-400">{title}</p>
                    {(interview.resumeFileName || interview.hasJobDescription) && (
            <div className="mt-3 flex flex-wrap justify-center gap-2 text-xs">
              {interview.resumeFileName && (
                <span className="rounded-full bg-emerald-500/20 px-3 py-1 text-emerald-300">
                  📄 {interview.resumeFileName}
                </span>
              )}
              {interview.hasJobDescription && (
                <span className="rounded-full bg-indigo-500/20 px-3 py-1 text-indigo-300">
                  💼 Tailored to job description
                </span>
              )}
            </div>
          )}
          <ul className="mt-5 space-y-2 text-left text-sm text-slate-300">
            <li>🎧 Use headphones so your mic doesn't hear the interviewer</li>
            <li>🎤 Allow the microphone when your browser asks (Chrome or Edge)</li>
            <li>
              🗣 Speak naturally. Your answer is sent after a few seconds of silence
            </li>
            <li>⏱ The session is timed (30 minutes)</li>
          </ul>
          {!micSupported && (
            <p className="mt-4 rounded-lg bg-amber-500/20 px-3 py-2 text-sm text-amber-300">
              This browser has no voice input, so you'll type your answers.
            </p>
          )}
          <button
            onClick={() => setStarted(true)}
            className="mt-6 w-full rounded-lg bg-indigo-600 py-3 font-semibold text-white hover:bg-indigo-500"
          >
            Join interview
          </button>
          <button
            onClick={() => navigate("/")}
            className="mt-2 w-full rounded-lg py-2 text-sm text-slate-400 hover:text-white"
          >
            Back
          </button>
        </div>
      </div>
    );
  }

  const answeredMain = turns.filter((t) => !t.isFollowUp && t.answer).length;
  const questionNo = Math.min(
    answeredMain + (done ? 0 : 1),
    interview.totalQuestions
  );

  const phase = done
    ? "done"
    : sending
    ? "thinking"
    : speaking
    ? "speaking"
    : listening
    ? "listening"
    : "idle";
  const statusLabel = {
    done: "Interview complete",
    thinking: "Thinking...",
    speaking: "Speaking...",
    listening: "Listening...",
    idle: "Your turn",
  }[phase];

  return (
    <div className="min-h-screen bg-slate-900 text-white">
      {/* Header */}
      <header className="flex items-center justify-between gap-3 border-b border-slate-700 bg-slate-800 px-4 py-3 sm:px-6">
        <span className="hidden text-lg font-bold text-indigo-400 md:inline">
          AI Mock Interview
        </span>
        <span className="text-sm font-medium text-slate-200 sm:text-base">
          {questionNo} of {interview.totalQuestions}: {title}
        </span>
        <div className="flex items-center gap-3">
          <span
            className={`rounded-lg bg-slate-700 px-3 py-1.5 font-mono text-sm ${
              elapsed >= TIME_LIMIT ? "text-amber-400" : "text-slate-200"
            }`}
          >
            ⏱ {fmt(elapsed)} / {fmt(TIME_LIMIT)}
          </span>
          <button
            onClick={handleEnd}
            disabled={sending || finishing}
            className="rounded-lg bg-red-600 px-3 py-1.5 text-sm font-semibold hover:bg-red-500 disabled:opacity-50"
          >
            End Session
          </button>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl gap-6 px-4 py-6 lg:grid-cols-2">
        {/* LEFT: the interviewer */}
        <section className="flex flex-col rounded-2xl bg-slate-800 p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">AI Interviewer</h2>
            {stageLabel && (
              <span className="rounded-full bg-indigo-500/20 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-indigo-300">
                {stageLabel}
              </span>
            )}
          </div>
          <InterviewerAvatar phase={phase} />
          <p className="text-center font-semibold tracking-widest text-slate-200">
            {INTERVIEWER_NAME.toUpperCase()}
          </p>

          <div className="mt-5 rounded-2xl rounded-bl-sm bg-slate-700/60 p-4">
            {lastTurn?.isFollowUp && waiting && (
              <span className="mb-1 block text-xs font-semibold uppercase text-amber-400">
                Follow-up
              </span>
            )}
            <div className="flex items-start justify-between gap-3">
              {sending ? (
                <div className="flex items-center gap-3 text-slate-300">
                  <span className="flex gap-1">
                    {[0, 1, 2].map((i) => (
                      <span
                        key={i}
                        className="h-2 w-2 animate-bounce rounded-full bg-cyan-300"
                        style={{ animationDelay: `${i * 150}ms` }}
                      />
                    ))}
                  </span>
                  <span>{THINKING_LINES[thinkingIdx]}</span>
                </div>
              ) : done ? (
                <p className="text-lg text-slate-100">{closing}</p>
              ) : (
                <div>
                  {currentReaction && (
                    <p className="mb-2 italic text-slate-400">{currentReaction}</p>
                  )}
                  <p className="text-lg text-slate-100">{currentQuestion}</p>
                </div>
              )}
              {!sending && !done && (
                <button
                  onClick={replay}
                  title="Replay"
                  className="shrink-0 text-xl text-slate-300 hover:text-white"
                >
                  🔊
                </button>
              )}
            </div>
            <p className="mt-3 text-right text-sm text-slate-400">{statusLabel}</p>
          </div>
        </section>

        {/* RIGHT: your answer */}
        <section className="flex flex-col rounded-2xl bg-slate-800 p-6">
          <h2 className="text-lg font-semibold">Your Answer</h2>

          {done ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-4 py-10 text-center">
              <p className="text-4xl">🎉</p>
              <p className="text-slate-300">
                That was the last question. Nicely done!
              </p>
              <button
                onClick={handleFinish}
                disabled={finishing}
                className="rounded-lg bg-emerald-600 px-6 py-3 font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
              >
                {finishing ? "Generating your scorecard..." : "Get my scorecard"}
              </button>
            </div>
          ) : (
            <>
              <textarea
                ref={textareaRef}
                rows={8}
                value={answer}
                readOnly={listening || sending}
                onChange={(e) => setAnswer(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) handleSend();
                }}
                placeholder={
                  voiceMode
                    ? "Your words will appear here as you speak..."
                    : "Type your answer here... (Ctrl + Enter to send)"
                }
                className="mt-3 w-full flex-1 resize-none rounded-xl border border-teal-600/60 bg-slate-900 p-4 text-lg text-slate-100 outline-none focus:ring-2 focus:ring-teal-500"
              />

              <div className="mt-5 flex justify-center">
                <button
                  onClick={handleMic}
                  disabled={!micSupported || sending}
                  className={`flex flex-col items-center gap-2 rounded-2xl border px-8 py-4 transition disabled:opacity-40 ${
                    listening
                      ? "border-red-500 bg-red-500/10"
                      : "border-teal-600 bg-slate-900 hover:bg-slate-700"
                  }`}
                >
                  <span
                    className={`flex h-14 w-14 items-center justify-center rounded-full text-2xl ${
                      listening ? "animate-pulse bg-red-600" : "bg-teal-600"
                    }`}
                  >
                    🎤
                  </span>
                  <span className="text-sm font-medium text-slate-200">
                    {listening ? "Tap to stop" : "Record / Dictate"}
                  </span>
                </button>
              </div>

              <div className="mt-5 flex gap-3">
                <button
                  onClick={toggleMute}
                  title="Turn the interviewer's voice on or off"
                  className="rounded-lg bg-slate-700 px-4 py-3 text-sm font-medium text-slate-200 hover:bg-slate-600"
                >
                  {muted ? "🔇 Unmute AI" : "🔊 Mute AI"}
                </button>
                <button
                  onClick={toggleMode}
                  disabled={!micSupported}
                  className="rounded-lg bg-slate-700 px-4 py-3 text-sm font-medium text-slate-200 hover:bg-slate-600 disabled:opacity-40"
                >
                  {voiceMode ? "⌨ Type Answer" : "🎙 Voice mode"}
                </button>
                <button
                  onClick={handleSend}
                  disabled={sending || !answer.trim()}
                  className="flex-1 rounded-lg bg-teal-600 px-4 py-3 font-semibold text-white hover:bg-teal-500 disabled:opacity-50"
                >
                  Finish Answer
                </button>
              </div>

              <p className="mt-3 text-xs text-slate-500">
                {voiceMode
                  ? "Hands-free: your mic opens after each question and your answer is sent after a few seconds of silence. Click Finish Answer to send sooner."
                  : "Typing mode: type your answer, or use Record / Dictate. Click Finish Answer to send."}
              </p>
            </>
          )}

          {(error || micError) && (
            <p className="mt-3 rounded-lg bg-red-500/20 px-3 py-2 text-sm text-red-300">
              {error || micError}
            </p>
          )}
        </section>
      </main>
    </div>
  );
}