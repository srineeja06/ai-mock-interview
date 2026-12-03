import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import api from "../api";

const scoreHex = (v) => (v >= 7 ? "#10b981" : v >= 5 ? "#f59e0b" : "#ef4444");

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

// The big circle that fills up to your score
function ScoreRing({ value }) {
  const size = 144;
  const stroke = 12;
  const r = (size - stroke) / 2;
  const circumference = 2 * Math.PI * r;
  const target = Math.min(1, Math.max(0, value / 10));
  const color = scoreHex(value);

  const [shown, setShown] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => setShown(target), 100);
    return () => clearTimeout(t);
  }, [target]);

  return (
    <div
      className="relative shrink-0 self-center"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="#334155"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - shown)}
          style={{ transition: "stroke-dashoffset 1s ease" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-4xl font-bold" style={{ color }}>
          {value.toFixed(1)}
        </span>
        <span className="text-xs text-slate-400">out of 10</span>
      </div>
    </div>
  );
}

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

// Shown when you hover a bar in the chart
function QuestionTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="max-w-xs rounded-lg border border-slate-600 bg-slate-800 p-3 text-sm shadow-lg">
      <p className="font-semibold text-white">
        {d.name}
        {d.followUp ? " (follow-up)" : ""}: {d.score}/10
      </p>
      <p className="mt-1 text-slate-300">{d.question}</p>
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

  const chartData = answered.map((t, i) => ({
    name: `Q${i + 1}`,
    score: t.score,
    followUp: t.isFollowUp,
    question: t.question,
  }));

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 text-white">
      {/* Top summary */}
      <div className="rounded-2xl bg-slate-800 p-6">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
          <ScoreRing value={overall} />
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

      {/* Per-question chart + skill bars */}
      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-2xl bg-slate-800 p-6">
          <h3 className="font-semibold">Performance by question</h3>
          <p className="mb-3 text-xs text-slate-400">
            Dashed line = target score of 7. Hover a bar to see the question.
          </p>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart
              data={chartData}
              margin={{ top: 20, right: 10, left: -20, bottom: 0 }}
            >
              <CartesianGrid stroke="#334155" strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="name" stroke="#94a3b8" tickLine={false} />
              <YAxis
                domain={[0, 10]}
                ticks={[0, 2, 4, 6, 8, 10]}
                stroke="#94a3b8"
                tickLine={false}
                axisLine={false}
              />
              <Tooltip
                content={<QuestionTooltip />}
                cursor={{ fill: "rgba(148,163,184,0.1)" }}
              />
              <ReferenceLine y={7} stroke="#818cf8" strokeDasharray="5 5" />
              <Bar dataKey="score" radius={[6, 6, 0, 0]} maxBarSize={48}>
                {chartData.map((d, i) => (
                  <Cell key={i} fill={scoreHex(d.score)} />
                ))}
                <LabelList dataKey="score" position="top" fill="#e2e8f0" fontSize={12} />
              </Bar>
            </BarChart>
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
                  <span className="mr-2 text-slate-500">Q{i + 1}</span>
                  {t.stage && (
                    <span className="mr-2 rounded bg-indigo-500/20 px-1.5 py-0.5 text-xs font-semibold uppercase text-indigo-300">
                      {t.stage}
                    </span>
                  )}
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