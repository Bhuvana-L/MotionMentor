require("dotenv").config();
const express = require("express");
const cors = require("cors");
const connectDB = require("./config/db");

const authRoutes = require("./routes/authRoutes");
const exerciseRoutes = require("./routes/exerciseRoutes");
const workoutRoutes = require("./routes/workoutRoutes");
const visionRoutes = require("./routes/visionRoutes");

const app = express();

app.use(cors({
  origin: [
    process.env.CLIENT_ORIGIN || "http://127.0.0.1:5500",
    "http://localhost:5500",
    "http://127.0.0.1:5500",
  ],
  credentials: true,
}));
// Frames are sent as base64 JPEG strings, which can be a few hundred KB.
app.use(express.json({ limit: "5mb" }));

app.get("/api/health", (req, res) => {
  res.json({ status: "ok", service: "motionmentor-backend" });
});

app.use("/api/auth", authRoutes);
app.use("/api/exercises", exerciseRoutes);
app.use("/api/workouts", workoutRoutes);
app.use("/api/vision", visionRoutes);

app.use((req, res) => {
  res.status(404).json({ error: "Route not found." });
});

// Centralized error handler
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: "Internal server error." });
});

const PORT = process.env.PORT || 5000;

connectDB().then(() => {
  app.listen(PORT, () => {
    console.log(`[MotionMentor] Backend API running on http://localhost:${PORT}`);
  });
});
