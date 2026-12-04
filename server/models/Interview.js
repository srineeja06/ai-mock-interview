import mongoose from "mongoose";

const turnSchema = new mongoose.Schema({
  question: String,
  reaction: { type: String, default: "" },
  stage: { type: String, default: "" },
  answer: { type: String, default: "" },
  isFollowUp: { type: Boolean, default: false },
  score: { type: Number, default: 0 },
  note: { type: String, default: "" },
  // Speech analytics for this answer
  metrics: {
    words: { type: Number, default: 0 },
    fillers: { type: Number, default: 0 },
    fillerWords: [{ word: String, count: Number }],
    wpm: { type: Number, default: 0 },
    speechSeconds: { type: Number, default: 0 },
    inputMode: { type: String, default: "" },
  },
  // A stronger version of the answer, written on request
  suggestion: {
    answer: { type: String, default: "" },
    tips: [String],
  },
});

const interviewSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    role: { type: String, required: true },
    level: { type: String, default: "Fresher" },
    totalQuestions: { type: Number, default: 5 },
    // Short profile built from the resume / job description (the PDF itself is never stored)
    context: { type: String, default: "" },
    resumeFileName: { type: String, default: "" },
    hasJobDescription: { type: Boolean, default: false },
    turns: [turnSchema],
    scorecard: {
      technical: Number,
      communication: Number,
      confidence: Number,
      problemSolving: Number,
      overall: Number,
      strengths: [String],
      improvements: [String],
      summary: String,
    },
    status: { type: String, enum: ["in-progress", "completed"], default: "in-progress" },
  },
  { timestamps: true }
);

export default mongoose.model("Interview", interviewSchema);