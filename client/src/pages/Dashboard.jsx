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
const MAX_JD = 3000;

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
  const [resume, setResume] = useState(null);
  const [jobDescription, setJobDescription] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleFile = (e) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // lets you pick the same file again later
    if (!file) return;
    if (file.type !== "application/pdf") {
      setError("Please choose a PDF file.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("Resume must be under 5 MB.");
      return;
    }
    setError("");
    setResume(file);
  };

  const handleStart = async () => {
    setError("");
    setLoading(true);
    try {
      const form = new FormData();
      form.append("role", customRole.trim() || role);
      form.append("level", level);
      form.append("totalQuestions", String(totalQuestions));
      form.append("jobDescription", jobDescription.trim());
      if (resume) form.append("resume", resume);

      const { data } = await api.post("/interview/start", form);
      navigate(`/interview/${data.interviewId}`);
    } catch (err) {
      setError(err.response?.data?.message || "Could not connect to server");
      setLoading(false);
    }
  };

  const personalized = Boolean(resume) || jobDescription.trim().length > 0;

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

        <section>
          <h3 className="mb-1 font-semibold text-white">
            4. Personalize <span className="font-normal text-slate-400">(optional)</span>
          </h3>
          <p className="mb-3 text-sm text-slate-400">
            Add your resume and a job description so the interviewer asks about{" "}
            <em>your</em> projects and what the job needs.
          </p>

          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-dashed border-slate-600 bg-slate-800 px-4 py-4 hover:border-slate-400">
            <div className="min-w-0">
              <p className="truncate font-medium text-slate-200">
                {resume ? `📄 ${resume.name}` : "Upload your resume (PDF, max 5 MB)"}
              </p>
              <p className="text-xs text-slate-400">
                {resume
                  ? `${Math.max(1, Math.round(resume.size / 1024))} KB`
                  : "Only a short summary is saved, never the file itself"}
              </p>
            </div>
            <span className="shrink-0 rounded-lg bg-slate-700 px-3 py-1.5 text-sm text-slate-200">
              {resume ? "Change" : "Choose file"}
            </span>
            <input
              type="file"
              accept="application/pdf,.pdf"
              onChange={handleFile}
              className="hidden"
            />
          </label>
          {resume && (
            <button
              onClick={() => setResume(null)}
              className="mt-2 text-sm text-slate-400 hover:text-red-400"
            >
              Remove resume
            </button>
          )}

          <textarea
            rows={5}
            maxLength={MAX_JD}
            value={jobDescription}
            onChange={(e) => setJobDescription(e.target.value)}
            placeholder="Paste a job description here (optional)..."
            className="mt-4 w-full resize-y rounded-lg bg-slate-700 px-4 py-3 text-white outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <p className="mt-1 text-right text-xs text-slate-500">
            {jobDescription.length} / {MAX_JD}
          </p>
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
          {loading
            ? personalized
              ? "Reading your details and preparing your interviewer..."
              : "Preparing your interviewer..."
            : "Start interview"}
        </button>
        {loading && (
          <p className="text-center text-sm text-slate-400">
            {personalized
              ? "This takes up to a minute: the AI reads your resume first, then writes your first question."
              : "The first run can take up to 30 seconds while the AI model loads."}
          </p>
        )}
      </div>
    </div>
  );
}