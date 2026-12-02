import "dotenv/config";
import express from "express";
import cors from "cors";
import connectDB from "./config/db.js";
import authRoutes from "./routes/auth.js";
import interviewRoutes from "./routes/interview.js";

connectDB();

const app = express();

// Middleware must come BEFORE the routes
app.use(cors());
app.use(express.json());

app.get("/", (req, res) => {
  res.json({ message: "Mock Interview server is running" });
});

app.use("/api/auth", authRoutes);
app.use("/api/interview", interviewRoutes);

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});