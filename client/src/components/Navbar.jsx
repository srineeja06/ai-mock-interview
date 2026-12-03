import { Link, NavLink } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const linkClass = ({ isActive }) =>
  `text-sm font-medium ${
    isActive ? "text-white" : "text-slate-400 hover:text-white"
  }`;

export default function Navbar() {
  const { user, logout } = useAuth();
  if (!user) return null;

  return (
    <nav className="flex items-center justify-between border-b border-slate-700 bg-slate-800 px-6 py-4">
      <div className="flex items-center gap-6">
        <Link to="/" className="text-lg font-bold text-indigo-400">
          AI Mock Interview
        </Link>
        <NavLink to="/" end className={linkClass}>
          New interview
        </NavLink>
        <NavLink to="/history" className={linkClass}>
          History
        </NavLink>
      </div>
      <div className="flex items-center gap-4">
        <span className="hidden text-slate-300 sm:inline">Hi, {user.name}</span>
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