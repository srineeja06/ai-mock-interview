export const firstQuestionPrompt = (role, level) => [
  {
    role: "system",
    content: `You are a professional interviewer conducting a mock interview for a ${level} ${role} position. Ask one clear question at a time. Respond ONLY with valid JSON.`,
  },
  {
    role: "user",
    content: `Start the interview with a friendly but relevant opening question suitable for a ${level} ${role}.
Return JSON in exactly this format: {"question": "your question here"}`,
  },
];

export const nextStepPrompt = ({ role, level, question, answer, history, askedQuestions }) => [
  {
    role: "system",
    content: `You are a strict but friendly interviewer for a ${level} ${role} position. You evaluate answers honestly and ask smart follow-ups. Respond ONLY with valid JSON.`,
  },
  {
    role: "user",
    content: `Earlier in the interview:
${history || "(nothing yet)"}

Question you just asked: "${question}"
Candidate's answer: "${answer}"

Questions already asked (never repeat these):
${askedQuestions.map((q) => "- " + q).join("\n")}

Do three things:
1. Score the answer from 0 to 10 and write a one-line evaluation.
2. Decide if a follow-up is needed (true if the answer was vague, shallow, or has an interesting point worth probing).
3. Write the next question. If needsFollowUp is true, it must dig deeper into THEIR answer. If false, ask a NEW question on a different topic.

Return JSON in exactly this format:
{"score": 7, "note": "one-line evaluation", "needsFollowUp": false, "nextQuestion": "the next question"}`,
  },
];

export const scorecardPrompt = ({ role, level, turns }) => {
  const transcript = turns
    .map(
      (t, i) =>
        `Q${i + 1}${t.isFollowUp ? " (follow-up)" : ""}: ${t.question}\nA: ${t.answer}\nScore: ${t.score}/10 - ${t.note}`
    )
    .join("\n\n");

  return [
    {
      role: "system",
      content: `You are an expert interview coach. You give honest, specific, constructive feedback. Respond ONLY with valid JSON.`,
    },
    {
      role: "user",
      content: `Here is a complete mock interview for a ${level} ${role} position:

${transcript}

Write the final feedback scorecard. All scores are numbers from 0 to 10.
Return JSON in exactly this format:
{
  "technical": 7,
  "communication": 6,
  "confidence": 6,
  "problemSolving": 7,
  "overall": 6.5,
  "strengths": ["strength 1", "strength 2"],
  "improvements": ["improvement 1", "improvement 2", "improvement 3"],
  "summary": "2 to 3 sentence overall summary"
}`,
    },
  ];
};