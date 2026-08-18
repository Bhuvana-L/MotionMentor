const mongoose = require("mongoose");

const GOALS = [
  "general_fitness",
  "weight_management",
  "strength",
  "endurance",
  "flexibility",
  "upper_body",
  "lower_body",
  "core",
];

const LEVELS = ["beginner", "intermediate", "advanced"];

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true }, // bcrypt hash, never plaintext
    goal: { type: String, enum: GOALS, default: "general_fitness" },
    level: { type: String, enum: LEVELS, default: "beginner" },

    // Simple aggregate stats kept in sync by the workout controller so the
    // progress dashboard can render quickly without recomputing every time.
    stats: {
      totalWorkouts: { type: Number, default: 0 },
      totalReps: { type: Number, default: 0 },
      totalDurationSeconds: { type: Number, default: 0 },
      averageFormScore: { type: Number, default: 0 },
      levelPoints: { type: Number, default: 0 }, // used for progression suggestions
    },

    voiceEnabled: { type: Boolean, default: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model("User", userSchema);
module.exports.GOALS = GOALS;
module.exports.LEVELS = LEVELS;
