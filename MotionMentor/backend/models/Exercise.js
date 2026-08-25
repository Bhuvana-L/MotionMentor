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
 * Exercise model — goal-based, single difficulty target per exercise.
 *
 * Key design decisions:
 *  - `goals[]`     — an exercise can belong to multiple goals
 *  - `targets`     — single rep/time/set target (no level gating)
 *  - `repBased`    — false for time-based exercises (plank, stretches, etc.)
 *  - `category`    — internal body-area tag kept for analytics
 *  - `cvSupported` — true if the Python vision service can analyse this
 *                    exercise; false for facial yoga, stretches, etc. where
 *                    we still count reps but skip MediaPipe analysis.
 */

const targetsSchema = new mongoose.Schema(
  {
    reps:        { type: Number },   // used when repBased=true
    seconds:     { type: Number },   // used when repBased=false
    sets:        { type: Number, default: 3 },
    restSeconds: { type: Number, default: 60 },
    notes:       { type: String },
  },
  { _id: false }
);

const exerciseSchema = new mongoose.Schema(
  {
    key:  { type: String, required: true, unique: true },
    name: { type: String, required: true },

    goals: [{ type: String, enum: ALL_GOALS }],

    targets: { type: targetsSchema, default: () => ({ reps: 10, sets: 3, restSeconds: 60 }) },

    category: {
      type: String,
      enum: [
        "cardio", "hiit", "upper_body", "lower_body", "core",
        "full_body", "mobility", "face", "relaxation",
      ],
      required: true,
    },

    instructions:  [{ type: String }],
    targetMuscles: [{ type: String }],
    formRules:     [{ type: String }],
    icon:          { type: String, default: "🏋️" },

    demoAnimation: { type: String },

    repBased: { type: Boolean, default: true },

    cvSupported: { type: Boolean, default: true },

    requiredLandmarks: [{ type: String }],
  },
  {
    timestamps: true,
    toJSON:   { virtuals: true },
    toObject: { virtuals: true },
  }
);

/**
 * Virtual `defaultTargets` — alias for `targets`.
 * Kept for compatibility with any code that reads ex.defaultTargets.
 */
exerciseSchema.virtual("defaultTargets").get(function () {
  return this.targets || { reps: 10, seconds: 30, sets: 3, restSeconds: 60 };
});

exerciseSchema.statics.ALL_GOALS = ALL_GOALS;

module.exports = mongoose.model("Exercise", exerciseSchema);
