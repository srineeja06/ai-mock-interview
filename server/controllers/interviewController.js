import Interview from "../models/Interview.js";
import { askJSON } from "../services/ollama.js";
import {
  firstQuestionPrompt,
  nextStepPrompt,
  scorecardPrompt,
} from "../services/prompts.js";
import { buildStages } from "../services/stages.js";

const clamp = (n) => Math.min(10, Math.max(0, Number(n) || 0));
const clean = (text, max) =>
  String(text || "")
    .trim()
    .replace(/^["']+|["']+$/g, "")
    .slice(0, max);

export const startInterview = async (req, res) => {
  try {
    const { role, level = "Fresher" } = req.body;
    if (!role) {
      return res.status(400).json({ message: "Role is required" });
    }
    const totalQuestions = Math.min(10, Math.max(1, Number(req.body.totalQuestions) || 5));
    const firstName = req.user.name.split(" ")[0];

    const data = await askJSON(firstQuestionPrompt(role, level, firstName));
    if (!data.question) throw new Error("AI did not return a question");

    const reaction = clean(data.greeting, 300);
    const question = clean(data.question, 300);

    const interview = await Interview.create({
      user: req.user._id,
      role,
      level,
      totalQuestions,
      turns: [{ question, reaction, stage: "Introduction" }],
    });

    res.status(201).json({
      interviewId: interview._id,
      reaction,
      question,
      stage: "Introduction",
      questionNumber: 1,
      totalQuestions,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const submitAnswer = async (req, res) => {
  try {
    const { answer } = req.body;
    if (!answer || !answer.trim()) {
      return res.status(400).json({ message: "Answer cannot be empty" });
    }

    const interview = await Interview.findOne({
      _id: req.params.id,
      user: req.user._id,
    });
    if (!interview) return res.status(404).json({ message: "Interview not found" });
    if (interview.status === "completed") {
      return res.status(400).json({ message: "Interview already finished" });
    }

    // The last turn is the question the user is answering right now
    const currentTurn = interview.turns[interview.turns.length - 1];
    currentTurn.answer = answer.trim();

    // How many MAIN questions have been asked so far, and what comes next
    const mainCount = interview.turns.filter((t) => !t.isFollowUp).length;
    const stages = buildStages(interview.totalQuestions);
    const nextStage = stages[mainCount]; // undefined when this was the last one

    // Only the last few earlier turns, to keep the AI fast
    const history = interview.turns
      .slice(-5, -1)
      .map((t) => `Q: ${t.question}\nA: ${t.answer}`)
      .join("\n\n");

    const ai = await askJSON(
      nextStepPrompt({
        role: interview.role,
        level: interview.level,
        question: currentTurn.question,
        answer: currentTurn.answer,
        history,
        askedQuestions: interview.turns.map((t) => t.question),
        stage: currentTurn.stage,
        nextStage,
        isFollowUpTurn: currentTurn.isFollowUp,
      })
    );

    currentTurn.score = clamp(ai.score);
    currentTurn.note = clean(ai.note, 300);

    // Rule: a follow-up only for weak answers, and at most ONE per main question
    const needsFollowUp =
      Boolean(ai.needsFollowUp) && currentTurn.score <= 6 && !currentTurn.isFollowUp;
    const finished = !needsFollowUp && mainCount >= interview.totalQuestions;

    if (finished) {
      await interview.save();
      return res.json({
        done: true,
        message: "Interview complete. Ready for your scorecard!",
        score: currentTurn.score,
        note: currentTurn.note,
      });
    }

    const nextQuestion = clean(ai.nextQuestion, 300);
    if (!nextQuestion) throw new Error("AI did not return the next question");

    const reaction = clean(ai.reaction, 200);
    const stage = needsFollowUp ? currentTurn.stage : nextStage;

    interview.turns.push({
      question: nextQuestion,
      reaction,
      stage,
      isFollowUp: needsFollowUp,
    });
    await interview.save();

    res.json({
      done: false,
      score: currentTurn.score,
      note: currentTurn.note,
      reaction,
      question: nextQuestion,
      stage,
      isFollowUp: needsFollowUp,
      questionNumber: needsFollowUp ? mainCount : mainCount + 1,
      totalQuestions: interview.totalQuestions,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const finishInterview = async (req, res) => {
  try {
    const interview = await Interview.findOne({
      _id: req.params.id,
      user: req.user._id,
    });
    if (!interview) return res.status(404).json({ message: "Interview not found" });

    // If a scorecard already exists, just return it
    if (interview.scorecard && interview.scorecard.overall !== undefined) {
      return res.json(interview);
    }

    const answered = interview.turns.filter((t) => t.answer && t.answer.trim());
    if (answered.length === 0) {
      return res.status(400).json({ message: "Answer at least one question first" });
    }

    const ai = await askJSON(
      scorecardPrompt({ role: interview.role, level: interview.level, turns: answered })
    );

    interview.scorecard = {
      technical: clamp(ai.technical),
      communication: clamp(ai.communication),
      confidence: clamp(ai.confidence),
      problemSolving: clamp(ai.problemSolving),
      overall: clamp(ai.overall),
      strengths: Array.isArray(ai.strengths) ? ai.strengths : [],
      improvements: Array.isArray(ai.improvements) ? ai.improvements : [],
      summary: ai.summary || "",
    };
    interview.status = "completed";
    await interview.save();

    res.json(interview);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getHistory = async (req, res) => {
  try {
    const interviews = await Interview.find({ user: req.user._id })
      .select("role level status scorecard.overall createdAt")
      .sort({ createdAt: -1 });
    res.json(interviews);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getInterview = async (req, res) => {
  try {
    const interview = await Interview.findOne({
      _id: req.params.id,
      user: req.user._id,
    });
    if (!interview) return res.status(404).json({ message: "Interview not found" });
    res.json(interview);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const deleteInterview = async (req, res) => {
  try {
    const interview = await Interview.findOneAndDelete({
      _id: req.params.id,
      user: req.user._id,
    });
    if (!interview) return res.status(404).json({ message: "Interview not found" });
    res.json({ message: "Interview deleted" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};