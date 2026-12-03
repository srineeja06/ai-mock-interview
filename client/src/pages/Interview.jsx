import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import api from "../api";
import useSpeechSynthesis from "../hooks/useSpeechSynthesis";
import useSpeechRecognition from "../hooks/useSpeechRecognition";

export default function Interview() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [interview, setInterview] = useState(null);
  const [turns, setTurns] = useState([]);
  const [answer, setAnswer] = useState("");
  const [sending, setSending] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const [voiceOn, setVoiceOn] = useState(true);
  const bottomRef = useRef(null);

  const {
    supported: ttsSupported,
    speaking,
    speak,
    stop: stopSpeaking,
  } = useSpeechSynthesis();

  const {
    supported: micSupported,
    listening,
    error: micError,
    start: startMic,
    stop: stopMic,
    abort: abortMic,
  } = useSpeechRecognition({ onText: setAnswer });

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

  // The question currently waiting for an answer
  const currentQuestion =
    turns.length && !done ? turns[turns.length - 1].question : "";

  // Read each new question aloud
  useEffect(() => {
    if (voiceOn && currentQuestion) speak(currentQuestion);
  }, [currentQuestion, voiceOn, speak]);

  // Keep the newest message in view
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [turns, sending]);

  const toggleVoice = () => {
    if (voiceOn) stopSpeaking();
    setVoiceOn(!voiceOn);
  };

  const handleMic = () => {
    if (listening) {
      stopMic();
      return;
    }
    stopSpeaking(); // so the mic doesn't hear the AI
    startMic(answer);
  };

  const handleSend = async () => {
    const text = answer.trim();
    if (!text || sending) return;
    abortMic();
    stopSpeaking();
    setError("");
    setSending(true);

    setTurns((prev) =>
      prev.map((t, i) => (i === prev.length - 1 ? { ...t, answer: text } : t))
    );
    setAnswer("");

    try {
      const { data } = await api.post(`/interview/${id}/answer`, { answer: text });
      setTurns((prev) => {
        const updated = [...prev];
        const last = updated.length - 1;
        updated[last] = { ...updated[last], score: data.score, note: data.note };
        if (!data.done) {
          updated.push({
            question: data.question,
            isFollowUp: data.isFollowUp,
            answer: "",
          });
        }
        return updated;
      });
      if (data.done) setDone(true);
    } catch (err) {
      setTurns((prev) =>
        prev.map((t, i) => (i === prev.length - 1 ? { ...t, answer: "" } : t))
      );
      setAnswer(text);
      setError(err.response?.data?.message || "Something went wrong. Try again.");
    } finally {
      setSending(false);
    }
  };

  const handleFinish = async () => {
    setError("");
    setFinishing(true);
    try {
      await api.post(`/interview/${id}/finish`);
      navigate(`/scorecard/${id}`);
    } catch (err) {
      setError(err.response?.data?.message || "Could not generate scorecard");
      setFinishing(false);
    }
  };

  if (!interview) {
    return (
      <p className="p-10 text-center text-slate-400">
        {error || "Loading interview..."}
      </p>
    );
  }

  const answeredMain = turns.filter((t) => !t.isFollowUp && t.answer).length;
  const progress = Math.min(100, (answeredMain / interview.totalQuestions) * 100);

  return (
    <div className="mx-auto flex max-w-3xl flex-col px-4">
      {/* Header */}
      <div className="py-5">
        <div className="flex items-center justify-between text-sm">
          <span className="font-semibold text-white">
            {interview.level} {interview.role}
          </span>
          <span className="text-slate-400">
            {Math.min(answeredMain + (done ? 0 : 1), interview.totalQuestions)} /{" "}
            {interview.totalQuestions}
          </span>
        </div>
        <div className="mt-2 h-2 rounded-full bg-slate-700">
          <div
            className="h-2 rounded-full bg-indigo-500 transition-all"
            style={{ width: `${progress}%` }}
          />
        </div>

        {ttsSupported && (
          <div className="mt-3 flex items-center gap-2 text-sm">
            <button
              onClick={toggleVoice}
              className="rounded-lg bg-slate-800 px-3 py-1.5 text-slate-300 hover:bg-slate-700"
            >
              {voiceOn ? "🔊 Voice: On" : "🔇 Voice: Off"}
            </button>
            {!done && currentQuestion && (
              <button
                onClick={() => speak(currentQuestion)}
                className="rounded-lg bg-slate-800 px-3 py-1.5 text-slate-300 hover:bg-slate-700"
              >
                ↻ Replay question
              </button>
            )}
            {speaking && <span className="text-xs text-indigo-300">Speaking...</span>}
          </div>
        )}
      </div>

      {/* Chat */}
      <div className="flex-1 space-y-4 pb-6">
        {turns.map((t, i) => (
          <div key={i} className="space-y-3">
            <div className="max-w-[85%] rounded-2xl rounded-tl-sm bg-slate-800 px-4 py-3 text-slate-100">
              {t.isFollowUp && (
                <span className="mb-1 block text-xs font-semibold uppercase text-amber-400">
                  Follow-up
                </span>
              )}
              {t.question}
            </div>

            {t.answer && (
              <div className="flex flex-col items-end gap-1">
                <div className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-tr-sm bg-indigo-600 px-4 py-3 text-white">
                  {t.answer}
                </div>
                {t.note && (
                  <span className="max-w-[85%] text-right text-xs text-slate-400">
                    {t.score}/10 · {t.note}
                  </span>
                )}
              </div>
            )}
          </div>
        ))}

        {sending && (
          <div className="w-fit animate-pulse rounded-2xl bg-slate-800 px-4 py-3 text-slate-400">
            Interviewer is thinking...
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Bottom bar */}
      <div className="sticky bottom-0 bg-slate-900 pb-5 pt-2">
        {(error || micError) && (
          <p className="mb-2 rounded-lg bg-red-500/20 px-3 py-2 text-sm text-red-300">
            {error || micError}
          </p>
        )}

        {done ? (
          <button
            onClick={handleFinish}
            disabled={finishing}
            className="w-full rounded-lg bg-emerald-600 py-3 font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
          >
            {finishing
              ? "Generating your scorecard..."
              : "Interview complete: get my scorecard"}
          </button>
        ) : (
          <>
            {listening && (
              <p className="mb-2 animate-pulse text-sm text-red-400">
                🔴 Listening... click the mic again when you are done speaking
              </p>
            )}
            {!micSupported && (
              <p className="mb-2 text-xs text-slate-500">
                Voice input needs Chrome or Edge. You can still type your answers.
              </p>
            )}
            <div className="flex gap-3">
              <textarea
                rows={3}
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) handleSend();
                }}
                disabled={sending || listening}
                placeholder="Type your answer, or click 🎤 to speak... (Ctrl + Enter to send)"
                className="flex-1 resize-none rounded-lg bg-slate-800 px-4 py-3 text-white outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-60"
              />
              <div className="flex flex-col gap-2 self-end">
                <button
                  type="button"
                  onClick={handleMic}
                  disabled={sending || !micSupported}
                  title={listening ? "Stop recording" : "Speak your answer"}
                  className={`rounded-lg px-4 py-3 text-lg text-white disabled:opacity-40 ${
                    listening
                      ? "animate-pulse bg-red-600"
                      : "bg-slate-700 hover:bg-slate-600"
                  }`}
                >
                  🎤
                </button>
                <button
                  onClick={handleSend}
                  disabled={sending || listening || !answer.trim()}
                  className="rounded-lg bg-indigo-600 px-4 py-3 font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
                >
                  Send
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}