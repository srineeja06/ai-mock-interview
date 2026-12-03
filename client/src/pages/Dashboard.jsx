import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import api from "../api";

const ROLES = [
  "Frontend Developer",
  "Backend Developer",
  "Full Stack Developer",
  "Data Analyst",
  "AI/ML Engineer",
  "HR Round",
];
const LEVELS = ["Fresher", "Intermediate", "Experienced"];
const COUNTS = [3, 5, 7];

const chip = (active) =>
  `rounded-lg border px-4 py-2 text-sm font-medium transition ${
    active
      ? "border-indigo-500 bg-indigo-600 text-white"
      : "border-slate-600 bg-slate-800 text-slate-300 hover:border-slate-400"
  }`;

export default function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [role, setRole] = useState(ROLES[0]);
  const [customRole, setCustomRole] = useState("");
  const [level, setLevel] = useState("Fresher");
  const [totalQuestions, setTotalQuestions] = useState(5);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleStart = async () => {
    setError("");
    setLoading(true);
    try {
      const { data } = await api.post("/interview/start", {
        role: customRole.trim() || role,
        level,
        totalQuestions,
      });
      navigate(`/interview/${data.interviewId}`);
    } catch (err) {
      setError(err.response?.data?.message || "Could not connect to server");
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h2 className="text-3xl font-bold text-white">Hi {user.name} 👋</h2>
      <p className="mt-2 text-slate-400">
        Set up your mock interview and the AI will do the rest.
      </p>

      <div className="mt-8 space-y-8 rounded-2xl bg-slate-800/60 p-6">
        <section>
          <h3 className="mb-3 font-semibold text-white">1. Pick a role</h3>
          <div className="flex flex-wrap gap-2">
            {ROLES.map((r) => (
              <button
                key={r}
                onClick={() => {
                  setRole(r);
                  setCustomRole("");
                }}
                className={chip(!customRole && role === r)}
              >
                {r}
              </button>
            ))}
          </div>
          <input
            type="text"
            placeholder="...or type your own role (e.g. Android Developer)"
            value={customRole}
            onChange={(e) => setCustomRole(e.target.value)}
            className="mt-3 w-full rounded-lg bg-slate-700 px-4 py-3 text-white outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </section>

        <section>
          <h3 className="mb-3 font-semibold text-white">2. Experience level</h3>
          <div className="flex flex-wrap gap-2">
            {LEVELS.map((l) => (
              <button key={l} onClick={() => setLevel(l)} className={chip(level === l)}>
                {l}
              </button>
            ))}
          </div>
        </section>

        <section>
          <h3 className="mb-3 font-semibold text-white">3. Number of questions</h3>
          <div className="flex flex-wrap gap-2">
            {COUNTS.map((c) => (
              <button
                key={c}
                onClick={() => setTotalQuestions(c)}
                className={chip(totalQuestions === c)}
              >
                {c} questions
              </button>
            ))}
          </div>
        </section>

        {error && (
          <p className="rounded-lg bg-red-500/20 px-3 py-2 text-sm text-red-300">
            {error}
          </p>
        )}

        <button
          onClick={handleStart}
          disabled={loading}
          className="w-full rounded-lg bg-indigo-600 py-3 font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
        >
          {loading ? "Preparing your interviewer..." : "Start interview"}
        </button>
        {loading && (
          <p className="text-center text-sm text-slate-400">
            The first run can take up to 30 seconds while the AI model loads.
          </p>
        )}
      </div>
    </div>
  );
}