import { useAuth } from "../context/AuthContext";

export default function Navbar() {
  const { user, logout } = useAuth();
  if (!user) return null;

  return (
    <nav className="flex items-center justify-between border-b border-slate-700 bg-slate-800 px-6 py-4">
      <h1 className="text-lg font-bold text-indigo-400">AI Mock Interview</h1>
      <div className="flex items-center gap-4">
        <span className="text-slate-300">Hi, {user.name}</span>
        <button
          onClick={logout}
          className="rounded-lg bg-slate-700 px-3 py-1.5 text-sm text-white hover:bg-slate-600"
        >
          Logout
        </button>
      </div>
    </nav>
  );
}