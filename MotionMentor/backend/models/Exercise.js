const mongoose = require("mongoose");

/**
 * `key`   – stable machine-readable id used by vision service and frontend
 *           (e.g. "squat", "bicep_curl").
 * `level` – numeric 1/2/3 maps to Beginner / Intermediate / Advanced.
 *           This is the primary organisation axis; category is kept for
 *           filtering/searching but not shown in the main UI.
 */
const exerciseSchema = new mongoose.Schema(
  {
    key:  { type: String, required: true, unique: true },
    name: { type: String, required: true },

    // Primary organisation: numeric level 1 = Beginner, 2 = Intermediate, 3 = Advanced
    level: { type: Number, enum: [1, 2, 3], required: true },

    // Secondary tag kept for internal filtering / analytics
    category: {
      type: String,
      enum: ["cardio", "hiit", "upper_body", "lower_body", "core", "full_body", "mobility"],
      required: true,
    },

    instructions:  [{ type: String }],
    targetMuscles: [{ type: String }],
    formRules:     [{ type: String }],
    icon:          { type: String, default: "🏋️" }, // emoji shown on exercise card

    // Reference demo: key references a CSS animation class in trainer.js
    demoAnimation: { type: String },

    // true = rep-counted, false = time-based (plank, wall sit)
    repBased: { type: Boolean, default: true },

    defaultTargets: {
      reps:        { type: Number },
      seconds:     { type: Number }, // used when repBased=false
      sets:        { type: Number, default: 3 },
      restSeconds: { type: Number, default: 60 },
    },

    // Pose landmark names the vision service MUST see for this exercise
    requiredLandmarks: [{ type: String }],
  },
  { timestamps: true }
);

module.exports = mongoose.model("Exercise", exerciseSchema);
