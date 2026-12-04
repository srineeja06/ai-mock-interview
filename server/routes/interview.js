import express from "express";
import { protect } from "../middleware/auth.js";
import { uploadResume } from "../middleware/upload.js";
import {
  startInterview,
  submitAnswer,
  finishInterview,
  getHistory,
  getInterview,
  deleteInterview,
  suggestBetterAnswer,
} from "../controllers/interviewController.js";

const router = express.Router();

router.post("/start", protect, uploadResume, startInterview);
router.get("/history", protect, getHistory);
router.post("/:id/answer", protect, submitAnswer);
router.post("/:id/finish", protect, finishInterview);
router.post("/:id/turns/:turnId/suggest", protect, suggestBetterAnswer);
router.get("/:id", protect, getInterview);
router.delete("/:id", protect, deleteInterview);

export default router;