function Waves({ active }) {
  return (
    <div
      className={`flex items-center gap-1 transition-opacity duration-300 ${
        active ? "opacity-100" : "opacity-0"
      }`}
    >
      {[0, 1, 2, 3].map((i) => (
        <span key={i} className="wave-bar" style={{ animationDelay: `${i * 0.12}s` }} />
      ))}
    </div>
  );
}

// phase: "idle" | "speaking" | "listening" | "thinking" | "done"
export default function InterviewerAvatar({ phase }) {
  const speaking = phase === "speaking";
  const listening = phase === "listening";
  const thinking = phase === "thinking";

  return (
    <div className="flex h-48 items-center justify-center gap-4">
      <Waves active={speaking} />

      <div className="relative flex items-center justify-center">
        {listening && (
          <span className="absolute h-40 w-40 animate-ping rounded-full bg-emerald-400/20" />
        )}
        <div
          className={`relative flex h-36 w-36 items-center justify-center rounded-full bg-gradient-to-br from-cyan-300/30 to-indigo-500/40 shadow-[0_0_40px_rgba(34,211,238,0.35)] ${
            thinking ? "animate-pulse" : "avatar-float"
          }`}
        >
          <div className="flex h-28 w-28 flex-col items-center justify-center gap-3 rounded-full bg-slate-900">
            <div className={`flex gap-6 ${thinking ? "eyes-think" : ""}`}>
              <span className="eye" />
              <span className="eye" />
            </div>
            <span className={`mouth ${speaking ? "mouth-talk" : ""}`} />
          </div>
        </div>
      </div>

      <Waves active={speaking} />
    </div>
  );
}