import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
} from "recharts";
import api from "../api";

const barColor = (v) =>
  v >= 7 ? "bg-emerald-500" : v >= 5 ? "bg-amber-500" : "bg-red-500";

const textColor = (v) =>
  v >= 7 ? "text-emerald-400" : v >= 5 ? "text-amber-400" : "text-red-400";

const verdict = (v) =>
  v >= 8
    ? "Excellent"
    : v >= 6.5
    ? "Good"
    : v >= 5
    ? "Needs practice"
    : "Keep practicing";

function ScoreBar({ label, value }) {
  const v = Number(value) || 0;
  return (
    <div>
      <div className="mb-1 flex justify-between text-sm">
        <span className="text-slate-300">{label}</span>
        <span className="font-semibold text-white">{v.toFixed(1)}/10</span>
      </div>
      <div className="h-2.5 rounded-full bg-slate-700">
        <div
          className={`h-2.5 rounded-full ${barColor(v)}`}
          style={{ width: `${v * 10}%` }}
        />
      </div>
    </div>
  );
}

export default function Scorecard() {
  const { id } = useParams();
  const [interview, setInterview] = useState(null);
  const [error, setError] = useState("");
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    api
      .get(`/interview/${id}`)
      .then(({ data }) => setInterview(data))
      .catch((err) =>
        setError(err.response?.data?.message || "Could not load scorecard")
      );
  }, [id]);

  const generate = async () => {
    setError("");
    setGenerating(true);
    try {
      const { data } = await api.post(`/interview/${id}/finish`);
      setInterview(data);
    } catch (err) {
      setError(err.response?.data?.message || "Could not generate scorecard");
    } finally {
      setGenerating(false);
    }
  };

  if (!interview) {
    return (
      <p className="p-10 text-center text-slate-400">
        {error || "Loading scorecard..."}
      </p>
    );
  }

  // Interview not finished yet: offer to generate the scorecard
  if (interview.status !== "completed") {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center text-white">
        <h2 className="text-2xl font-bold">Scorecard not ready yet</h2>
        <p className="mt-2 text-slate-400">
          This interview hasn't been scored. You can generate the scorecard from
          the questions you've answered so far, or go back and continue.
        </p>
        {error && (
          <p className="mt-4 rounded-lg bg-red-500/20 px-3 py-2 text-sm text-red-300">
            {error}
          </p>
        )}
        <div className="mt-6 flex justify-center gap-3">
          <button
            onClick={generate}
            disabled={generating}
            className="rounded-lg bg-indigo-600 px-5 py-3 font-semibold hover:bg-indigo-500 disabled:opacity-50"
          >
            {generating ? "Generating..." : "Generate scorecard"}
          </button>
          <Link
            to={`/interview/${id}`}
            className="rounded-lg bg-slate-700 px-5 py-3 font-semibold hover:bg-slate-600"
          >
            Continue interview
          </Link>
        </div>
      </div>
    );
  }

  const sc = interview.scorecard;
  const overall = Number(sc.overall) || 0;
  const answered = interview.turns.filter((t) => t.answer);

  const radarData = [
    { skill: "Technical", value: sc.technical },
    { skill: "Communication", value: sc.communication },
    { skill: "Confidence", value: sc.confidence },
    { skill: "Problem Solving", value: sc.problemSolving },
  ];

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 text-white">
      {/* Top summary */}
      <div className="rounded-2xl bg-slate-800 p-6">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
          <div className="flex h-36 w-36 shrink-0 flex-col items-center justify-center self-center rounded-full border-8 border-slate-700">
            <span className={`text-4xl font-bold ${textColor(overall)}`}>
              {overall.toFixed(1)}
            </span>
            <span className="text-xs text-slate-400">out of 10</span>
          </div>
          <div>
            <p className="text-sm text-slate-400">
              {interview.level} {interview.role} ·{" "}
              {new Date(interview.createdAt).toLocaleDateString()}
            </p>
            <h2 className={`mt-1 text-3xl font-bold ${textColor(overall)}`}>
              {verdict(overall)}
            </h2>
            <p className="mt-3 text-slate-300">{sc.summary}</p>
          </div>
        </div>
      </div>

      {/* Radar chart + bars */}
      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-2xl bg-slate-800 p-6">
          <h3 className="mb-2 font-semibold">Skill overview</h3>
          <ResponsiveContainer width="100%" height={280}>
            <RadarChart data={radarData} outerRadius="70%">
              <PolarGrid stroke="#475569" />
              <PolarAngleAxis dataKey="skill" tick={{ fill: "#cbd5e1", fontSize: 12 }} />
              <PolarRadiusAxis domain={[0, 10]} tick={false} axisLine={false} />
              <Radar
                dataKey="value"
                stroke="#818cf8"
                fill="#6366f1"
                fillOpacity={0.5}
              />
            </RadarChart>
          </ResponsiveContainer>
        </div>

        <div className="space-y-5 rounded-2xl bg-slate-800 p-6">
          <h3 className="font-semibold">Score breakdown</h3>
          <ScoreBar label="Technical knowledge" value={sc.technical} />
          <ScoreBar label="Communication" value={sc.communication} />
          <ScoreBar label="Confidence" value={sc.confidence} />
          <ScoreBar label="Problem solving" value={sc.problemSolving} />
        </div>
      </div>

      {/* Strengths and improvements */}
      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-2xl bg-slate-800 p-6">
          <h3 className="mb-3 font-semibold text-emerald-400">Strengths</h3>
          <ul className="space-y-2 text-slate-300">
            {sc.strengths.map((s, i) => (
              <li key={i} className="flex gap-2">
                <span className="text-emerald-400">✓</span>
                <span>{s}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-2xl bg-slate-800 p-6">
          <h3 className="mb-3 font-semibold text-amber-400">Areas to improve</h3>
          <ul className="space-y-2 text-slate-300">
            {sc.improvements.map((s, i) => (
              <li key={i} className="flex gap-2">
                <span className="text-amber-400">→</span>
                <span>{s}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Question by question */}
      <div className="rounded-2xl bg-slate-800 p-6">
        <h3 className="mb-4 font-semibold">Question by question</h3>
        <div className="space-y-4">
          {answered.map((t, i) => (
            <div key={i} className="rounded-xl bg-slate-900/60 p-4">
              <div className="flex items-start justify-between gap-4">
                <p className="font-medium text-slate-100">
                  {t.isFollowUp && (
                    <span className="mr-2 rounded bg-amber-500/20 px-1.5 py-0.5 text-xs font-semibold uppercase text-amber-400">
                      Follow-up
                    </span>
                  )}
                  {t.question}
                </p>
                <span
                  className={`shrink-0 rounded-lg bg-slate-800 px-2.5 py-1 text-sm font-bold ${textColor(
                    t.score
                  )}`}
                >
                  {t.score}/10
                </span>
              </div>
              <p className="mt-2 whitespace-pre-wrap text-sm text-slate-400">
                <span className="font-semibold text-slate-300">Your answer: </span>
                {t.answer}
              </p>
              {t.note && (
                <p className="mt-2 text-sm text-indigo-300">💬 {t.note}</p>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="flex gap-3">
        <Link
          to="/"
          className="rounded-lg bg-indigo-600 px-5 py-3 font-semibold hover:bg-indigo-500"
        >
          Start new interview
        </Link>
      </div>
    </div>
  );
}