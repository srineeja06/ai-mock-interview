export const INTERVIEWER_NAME = "Aura";

const STAGE_GUIDE = {
  Introduction:
    "a friendly warm-up question about the candidate's background, studies, or interest in this role",
  Technical:
    "one focused technical question that tests core knowledge or practical skills for this role at this level. Prefer 'how would you...' or 'explain...' questions over trivia",
  Behavioral:
    "one situational or behavioral question about teamwork, a challenge, a deadline, or a mistake, inviting a real example from their experience",
};

export const firstQuestionPrompt = (role, level, candidateName) => [
  {
    role: "system",
    content: `You are ${INTERVIEWER_NAME}, a warm and professional AI interviewer. You speak naturally, like a real person, in short sentences. Respond ONLY with valid JSON.`,
  },
  {
    role: "user",
    content: `You are about to start a mock interview with ${candidateName} for a ${level} ${role} position.

Write two things:
1. "greeting": one or two short, friendly spoken sentences. Welcome ${candidateName} by first name, say you are ${INTERVIEWER_NAME} and you will be their interviewer today, and mention the role.
2. "question": a warm-up opening question (for example about their background or why they chose this field). One question, under 25 words.

Return JSON in exactly this format: {"greeting": "...", "question": "..."}`,
  },
];

export const nextStepPrompt = ({
  role,
  level,
  question,
  answer,
  history,
  askedQuestions,
  stage,
  nextStage,
  isFollowUpTurn,
}) => [
  {
    role: "system",
    content: `You are ${INTERVIEWER_NAME}, a warm, professional interviewer running a ${level} ${role} interview. You listen carefully and react naturally like a human. You never reveal scores to the candidate. Respond ONLY with valid JSON.`,
  },
  {
    role: "user",
    content: `Earlier in the interview:
${history || "(nothing yet)"}

Current stage: ${stage || "General"}
Question you just asked: "${question}"
Candidate's answer: "${answer}"

Questions already asked (never repeat these):
${askedQuestions.map((q) => "- " + q).join("\n")}

Do four things:
1. "score": rate the answer from 0 to 10, and "note": a one-line evaluation for the final feedback report (this is NOT spoken aloud).
2. "needsFollowUp": true ONLY if the score is 6 or lower and a follow-up would help. ${
      isFollowUpTurn
        ? "This answer was already a follow-up, so it MUST be false."
        : "Otherwise false."
    }
3. "reaction": ONE short spoken sentence (max 20 words) reacting to something specific the candidate said, like a real interviewer would. Never mention scores or numbers. Do not ask a question here. Vary your wording and do not start with "Great" every time. If the answer was weak, stay kind and neutral (for example "Okay, that's a start.").
4. "nextQuestion": if needsFollowUp is true, probe deeper into THEIR answer in the same stage. Otherwise ${
      nextStage
        ? `ask a NEW question for the ${nextStage} stage: ${STAGE_GUIDE[nextStage]}`
        : `this was the last planned question, so use an empty string ""`
    }. Keep it under 30 words, in plain spoken language (no lists, no markdown).

Return JSON in exactly this format:
{"score": 6, "note": "one-line evaluation", "needsFollowUp": false, "reaction": "short reaction", "nextQuestion": "the next question"}`,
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