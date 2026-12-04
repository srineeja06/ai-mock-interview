// Filler words and crutch phrases we count
const FILLERS = [
  "um", "umm", "uh", "uhh", "uhm", "er", "erm", "hmm",
  "you know", "i mean", "kind of", "sort of",
  "basically", "actually", "literally",
];

export function analyzeAnswer(text, speechSeconds = 0, inputMode = "typed") {
  const clean = String(text || "").trim();
  const words = clean ? clean.split(/\s+/).length : 0;

  const fillerWords = [];
  let fillers = 0;
  for (const f of FILLERS) {
    const re = new RegExp(`\\b${f.replace(/ /g, "\\s+")}\\b`, "gi");
    const count = (clean.match(re) || []).length;
    if (count) {
      fillerWords.push({ word: f, count });
      fillers += count;
    }
  }

  const mode = inputMode === "voice" ? "voice" : "typed";
  const seconds = Math.min(600, Math.max(0, Number(speechSeconds) || 0));
  // Pace only makes sense for spoken answers that are long enough to measure
  const wpm =
    mode === "voice" && seconds >= 5 && words >= 10
      ? Math.round((words / seconds) * 60)
      : 0;

  return { words, fillers, fillerWords, wpm, speechSeconds: seconds, inputMode: mode };
}