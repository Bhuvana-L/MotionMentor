const Exercise = require("../models/Exercise");
const User     = require("../models/User");

const GOAL_META = {
  general_fitness:   { label: "General Fitness",        icon: "🏃" },
  weight_management: { label: "Weight Management",      icon: "⚡" },
  strength:          { label: "Strength & Muscle",      icon: "💪" },
  endurance:         { label: "Endurance",              icon: "🔥" },
  flexibility:       { label: "Flexibility & Mobility", icon: "🧘" },
  facial_yoga:       { label: "Face Workout",           icon: "😊" },
  stress_relaxation: { label: "Stress & Relaxation",    icon: "🌿" },
};

/**
 * GET /api/exercises
 * Query params:
 *   goal   – filter by goal slug (e.g. "general_fitness")
 *   search – case-insensitive name search
 */
exports.listExercises = async (req, res) => {
  try {
    const filter = {};
    if (req.query.goal)   filter.goals = req.query.goal;
    if (req.query.search) filter.name  = { $regex: req.query.search, $options: "i" };

    const exercises = await Exercise.find(filter).sort({ name: 1 });
    res.json({ exercises });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Could not fetch exercises." });
  }
};

/**
 * GET /api/exercises/:key
 * Returns a single exercise with its targets.
 */
exports.getExercise = async (req, res) => {
  try {
    const exercise = await Exercise.findOne({ key: req.params.key });
    if (!exercise) return res.status(404).json({ error: "Exercise not found." });

    const targets = exercise.targets ||
      { reps: 10, seconds: 30, sets: 3, restSeconds: 60 };

    res.json({ exercise, targets });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Could not fetch exercise." });
  }
};

/**
 * GET /api/exercises/goals
 * Returns all goal slugs with label, icon, exercise count,
 * and (if authenticated) the user's avg form score for each goal.
 */
exports.listGoals = async (req, res) => {
  try {
    const counts = await Exercise.aggregate([
      { $unwind: "$goals" },
      { $group: { _id: "$goals", count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]);

    // Load user stats if available
    let goalProgressMap = {};
    if (req.user?.id) {
      const user = await User.findById(req.user.id);
      if (user) {
        for (const gp of user.goalProgress || []) {
          goalProgressMap[gp.goal] = gp;
        }
      }
    }

    const goals = counts.map(c => {
      const gp = goalProgressMap[c._id];
      return {
        key:          c._id,
        label:        GOAL_META[c._id]?.label || c._id,
        icon:         GOAL_META[c._id]?.icon  || "🏋️",
        count:        c.count,
        avgFormScore: gp?.avgFormScore  ?? 0,
        totalSessions: gp?.totalSessions ?? 0,
      };
    });

    res.json({ goals });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Could not fetch goals." });
  }
};

/**
 * GET /api/exercises/for-goal/:goal
 * Returns all exercises for a goal as a flat list (no level grouping).
 */
exports.exercisesForGoal = async (req, res) => {
  try {
    const { goal } = req.params;

    const exercises = await Exercise.find({ goals: goal }).sort({ name: 1 });

    const withTargets = exercises.map(ex => {
      const obj = ex.toJSON();
      obj.targets = ex.targets || { reps: 10, seconds: 30, sets: 3, restSeconds: 60 };
      return obj;
    });

    res.json({
      goal,
      goalLabel: GOAL_META[goal]?.label || goal,
      goalIcon:  GOAL_META[goal]?.icon  || "🏋️",
      exercises: withTargets,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Could not fetch exercises for goal." });
  }
};
