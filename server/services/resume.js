import { extractText, getDocumentProxy } from "unpdf";

export async function pdfToText(buffer) {
  const pdf = await getDocumentProxy(new Uint8Array(buffer));
  const { text } = await extractText(pdf, { mergePages: true });
  return String(text || "")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

// Turns the AI's profile JSON into a short block of text for later prompts
const list = (arr, n) =>
  Array.isArray(arr)
    ? arr
        .slice(0, n)
        .map((x) => String(x || "").trim())
        .filter(Boolean)
        .join(", ")
    : "";

export function buildContext(profile, { hasResume, hasJD }) {
  const p = profile || {};
  const lines = [];

  if (hasResume) {
    if (p.candidateSummary) lines.push(`Summary: ${p.candidateSummary}`);
    if (p.education) lines.push(`Education: ${p.education}`);
    if (p.experience) lines.push(`Experience: ${p.experience}`);
    const skills = list(p.skills, 12);
    if (skills) lines.push(`Skills: ${skills}`);
    if (Array.isArray(p.projects) && p.projects.length) {
      lines.push("Projects:");
      p.projects.slice(0, 4).forEach((pr) => {
        if (!pr || !pr.name) return;
        lines.push(
          `- ${pr.name}${pr.tech ? ` (${pr.tech})` : ""}: ${pr.summary || ""}`
        );
      });
    }
  }
  if (hasJD) {
    const req = list(p.jobRequirements, 8);
    if (req) lines.push(`Job requirements: ${req}`);
  }
  const focus = list(p.focusTopics, 5);
  if (focus) lines.push(`Good topics to probe: ${focus}`);

  return lines.join("\n").slice(0, 2000);
}