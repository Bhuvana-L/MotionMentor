const mongoose = require("mongoose");

const ALL_GOALS = [
  "general_fitness","weight_management","strength","endurance",
  "flexibility","facial_yoga","stress_relaxation",
];

const workoutSessionSchema = new mongoose.Schema(
  {
    userId:     { type: mongoose.Schema.Types.ObjectId, ref: "User",     required: true },
    exerciseId: { type: mongoose.Schema.Types.ObjectId, ref: "Exercise", required: true },
    exerciseKey: { type: String, required: true },

    // Which goal this session was performed under
    goal: { type: String, enum: ALL_GOALS, default: "general_fitness" },

    repetitions:        { type: Number, default: 0 },
    correctRepetitions: { type: Number, default: 0 },
    formScore:          { type: Number, default: 0 },   // 0–100

    // Error code → count map,  e.g. { insufficient_depth: 4 }
    errors:   { type: mongoose.Schema.Types.Mixed, default: {} },
    topError: { type: String, default: null },

    durationSeconds: { type: Number, default: 0 },
    plankSeconds:    { type: Number, default: null },

    date: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

module.exports = mongoose.model("WorkoutSession", workoutSessionSchema);
