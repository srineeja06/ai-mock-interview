import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import api from "../api";

const textColor = (v) =>
  v >= 7 ? "text-emerald-400" : v >= 5 ? "text-amber-400" : "text-red-400";

export default function History() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .get("/interview/history")
      .then(({ data }) => setItems(data))
      .catch((err) =>
        setError(err.response?.data?.message || "Could not load history")
      )
      .finally(() => setLoading(false));
  }, []);

  const handleDelete = async (id) => {
    if (!window.confirm("Delete this interview? This cannot be undone.")) return;
    try {
      await api.delete(`/interview/${id}`);
      setItems((prev) => prev.filter((i) => i._id !== id));
    } catch (err) {
      setError(err.response?.data?.message || "Could not delete interview");
    }
  };

  if (loading) {
    return <p className="p-10 text-center text-slate-400">Loading history...</p>;
  }

  const completed = items.filter(
    (i) => i.status === "completed" && i.scorecard?.overall !== undefined
  );
  const scores = completed.map((i) => i.scorecard.overall);
  const average = scores.length
    ? scores.reduce((a, b) => a + b, 0) / scores.length
    : 0;
  const best = scores.length ? Math.max(...scores) : 0;

  // Oldest to newest for the chart (history comes newest first)
  const chartData = [...completed].reverse().map((i, idx) => ({
    name: `#${idx + 1}`,
    role: i.role,
    date: new Date(i.createdAt).toLocaleDateString(),
    score: i.scorecard.overall,
  }));

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 text-white">
      <h2 className="text-3xl font-bold">Your history</h2>

      {error && (
        <p className="rounded-lg bg-red-500/20 px-3 py-2 text-sm text-red-300">
          {error}
        </p>
      )}

      {items.length === 0 ? (
        <div className="rounded-2xl bg-slate-800 p-10 text-center">
          <p className="text-slate-300">You haven't done any interviews yet.</p>
          <Link
            to="/"
            className="mt-4 inline-block rounded-lg bg-indigo-600 px-5 py-3 font-semibold hover:bg-indigo-500"
          >
            Start your first interview
          </Link>
        </div>
      ) : (
        <>
          {/* Stats */}
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl bg-slate-800 p-5">
              <p className="text-sm text-slate-400">Interviews</p>
              <p className="mt-1 text-3xl font-bold">{items.length}</p>
            </div>
            <div className="rounded-2xl bg-slate-800 p-5">
              <p className="text-sm text-slate-400">Average score</p>
              <p className="mt-1 text-3xl font-bold">
                {completed.length ? average.toFixed(1) : "-"}
              </p>
            </div>
            <div className="rounded-2xl bg-slate-800 p-5">
              <p className="text-sm text-slate-400">Best score</p>
              <p className="mt-1 text-3xl font-bold">
                {completed.length ? best.toFixed(1) : "-"}
              </p>
            </div>
          </div>

          {/* Progress chart */}
          <div className="rounded-2xl bg-slate-800 p-6">
            <h3 className="mb-4 font-semibold">Progress over time</h3>
            {chartData.length >= 2 ? (
              <ResponsiveContainer width="100%" height={240}>
                <LineChart data={chartData}>
                  <CartesianGrid stroke="#334155" strokeDasharray="3 3" />
                  <XAxis dataKey="name" stroke="#94a3b8" />
                  <YAxis domain={[0, 10]} stroke="#94a3b8" />
                  <Tooltip
                    contentStyle={{
                      background: "#1e293b",
                      border: "1px solid #475569",
                      borderRadius: 8,
                    }}
                    labelFormatter={(_, p) =>
                      p?.[0] ? `${p[0].payload.role} · ${p[0].payload.date}` : ""
                    }
                  />
                  <Line
                    type="monotone"
                    dataKey="score"
                    stroke="#818cf8"
                    strokeWidth={3}
                    dot={{ r: 5, fill: "#6366f1" }}
                  />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-sm text-slate-400">
                Complete at least 2 interviews to see your progress chart.
              </p>
            )}
          </div>

          {/* List */}
          <div className="space-y-3">
            {items.map((i) => {
              const isDone = i.status === "completed";
              const score = i.scorecard?.overall;
              return (
                <div
                  key={i._id}
                  className="flex items-center gap-3 rounded-2xl bg-slate-800 p-4"
                >
                  <Link
                    to={isDone ? `/scorecard/${i._id}` : `/interview/${i._id}`}
                    className="flex flex-1 items-center justify-between gap-4 rounded-lg hover:opacity-80"
                  >
                    <div>
                      <p className="font-semibold">
                        {i.level} {i.role}
                      </p>
                      <p className="text-sm text-slate-400">
                        {new Date(i.createdAt).toLocaleString()}
                      </p>
                    </div>
                    {isDone && score !== undefined ? (
                      <span className={`text-2xl font-bold ${textColor(score)}`}>
                        {score.toFixed(1)}
                        <span className="text-sm text-slate-400">/10</span>
                      </span>
                    ) : (
                      <span className="rounded-lg bg-amber-500/20 px-3 py-1 text-sm font-semibold text-amber-400">
                        In progress · Resume
                      </span>
                    )}
                  </Link>
                  <button
                    onClick={() => handleDelete(i._id)}
                    title="Delete interview"
                    className="rounded-lg bg-slate-700 px-3 py-2 text-slate-300 hover:bg-red-600 hover:text-white"
                  >
                    🗑
                  </button>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}