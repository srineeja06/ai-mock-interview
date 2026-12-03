import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import api from "../api";

export default function Scorecard() {
  const { id } = useParams();
  const [interview, setInterview] = useState(null);

  useEffect(() => {
    api.get(`/interview/${id}`).then(({ data }) => setInterview(data));
  }, [id]);

  if (!interview) {
    return <p className="p-10 text-center text-slate-400">Loading...</p>;
  }

  const sc = interview.scorecard;

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 text-white">
      <h2 className="text-3xl font-bold">Your Scorecard</h2>
      <p className="mt-1 text-slate-400">
        {interview.level} {interview.role}
      </p>
      <p className="mt-6 text-5xl font-bold text-indigo-400">
        {sc?.overall ?? "-"} <span className="text-xl text-slate-400">/ 10</span>
      </p>
      <p className="mt-4 text-slate-300">{sc?.summary}</p>
      <Link
        to="/"
        className="mt-8 inline-block rounded-lg bg-indigo-600 px-5 py-3 font-semibold hover:bg-indigo-500"
      >
        New interview
      </Link>
    </div>
  );
}