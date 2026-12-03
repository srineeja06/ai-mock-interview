import express from "express";
import { protect } from "../middleware/auth.js";
import {
  startInterview,
  submitAnswer,
  finishInterview,
  getHistory,
  getInterview,
  deleteInterview,
} from "../controllers/interviewController.js";

const router = express.Router();

router.post("/start", protect, startInterview);
router.get("/history", protect, getHistory);
router.post("/:id/answer", protect, submitAnswer);
router.post("/:id/finish", protect, finishInterview);
router.get("/:id", protect, getInterview);
router.delete("/:id", protect, deleteInterview);

export default router;