const mongoose = require("mongoose");

const workoutSessionSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    exerciseId: { type: mongoose.Schema.Types.ObjectId, ref: "Exercise", required: true },
    exerciseKey: { type: String, required: true },
    difficulty: { type: String, enum: ["beginner", "intermediate", "advanced"], required: true },

    repetitions: { type: Number, default: 0 },
    correctRepetitions: { type: Number, default: 0 },
    formScore: { type: Number, default: 0 }, // 0-100

    // Tally of error codes -> count, e.g. { insufficient_depth: 4 }
    errors: { type: mongoose.Schema.Types.Mixed, default: {} },
    topError: { type: String, default: null },

    durationSeconds: { type: Number, default: 0 },
    plankSeconds: { type: Number, default: null },

    date: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

module.exports = mongoose.model("WorkoutSession", workoutSessionSchema);
