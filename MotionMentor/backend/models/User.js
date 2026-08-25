const mongoose = require("mongoose");

const ALL_GOALS = [
  "general_fitness",
  "weight_management",
  "strength",
  "endurance",
  "flexibility",
  "facial_yoga",
  "stress_relaxation",
];

/**
 * Per-goal stats tracking (no levels — just session/form data).
 */
const goalProgressSchema = new mongoose.Schema(
  {
    goal:         { type: String, enum: ALL_GOALS, required: true },
    avgFormScore: { type: Number, default: 0 },
    totalSessions:{ type: Number, default: 0 },
    totalReps:    { type: Number, default: 0 },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    name:  { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true }, // bcrypt hash

    // Primary goal — shown on dashboard, used to filter exercises by default
    goal: { type: String, enum: ALL_GOALS, default: "general_fitness" },

    // Per-goal stats (created lazily when user first trains for a goal)
    goalProgress: [goalProgressSchema],

    // Global aggregate stats for the dashboard summary
    stats: {
      totalWorkouts:        { type: Number, default: 0 },
      totalReps:            { type: Number, default: 0 },
      totalDurationSeconds: { type: Number, default: 0 },
      averageFormScore:     { type: Number, default: 0 },
    },

    voiceEnabled: { type: Boolean, default: true },
  },
  { timestamps: true }
);

/**
 * Get or initialise the stats record for a given goal.
 * Returns the subdocument (mutates the array if new).
 */
userSchema.methods.getGoalProgress = function (goal) {
  let gp = this.goalProgress.find(g => g.goal === goal);
  if (!gp) {
    this.goalProgress.push({ goal, avgFormScore: 0, totalSessions: 0, totalReps: 0 });
    gp = this.goalProgress[this.goalProgress.length - 1];
  }
  return gp;
};

module.exports = mongoose.model("User", userSchema);
module.exports.ALL_GOALS = ALL_GOALS;
