const WorkoutSession = require("../models/WorkoutSession");
const Exercise       = require("../models/Exercise");
const User           = require("../models/User");

// ─── Goal metadata ────────────────────────────────────────────────────────────
const GOAL_META = {
  general_fitness:   { label: "General Fitness",        icon: "🏃" },
  weight_management: { label: "Weight Management",      icon: "⚡" },
  strength:          { label: "Strength & Muscle",      icon: "💪" },
  endurance:         { label: "Endurance",              icon: "🔥" },
  flexibility:       { label: "Flexibility & Mobility", icon: "🧘" },
  facial_yoga:       { label: "Face Workout",           icon: "😊" },
  stress_relaxation: { label: "Stress & Relaxation",    icon: "🌿" },
};

// ─── recordSession ────────────────────────────────────────────────────────────
/**
 * Persists a completed workout session and updates per-goal stats.
 * Exported so visionController can call it directly.
 */
async function recordSession(userId, payload) {
  const {
    exerciseKey,
    goal,
    repetitions        = 0,
    correctRepetitions = 0,
    formScore          = 0,
    errors             = {},
    topError           = null,
    durationSeconds    = 0,
    plankSeconds       = null,
  } = payload;

  // Resolve exercise
  const exercise = await Exercise.findOne({ key: exerciseKey });
  if (!exercise) throw new Error(`Unknown exercise key: ${exerciseKey}`);

  // Which goal to credit — use payload value, fall back to first goal on the exercise
  const creditGoal = goal || exercise.goals?.[0] || "general_fitness";

  // Persist session
  const session = await WorkoutSession.create({
    userId,
    exerciseId:  exercise._id,
    exerciseKey,
    goal:        creditGoal,
    repetitions,
    correctRepetitions,
    formScore,
    errors,
    topError,
    durationSeconds,
    plankSeconds,
  });

  // Load user and update stats
  const user = await User.findById(userId);
  if (!user) throw new Error("User not found.");

  // Global stats
  const prevTotal = user.stats.totalWorkouts;
  user.stats.totalWorkouts        += 1;
  user.stats.totalReps            += repetitions;
  user.stats.totalDurationSeconds += durationSeconds;
  user.stats.averageFormScore      = Math.round(
    (user.stats.averageFormScore * prevTotal + formScore) / (prevTotal + 1)
  );

  // Per-goal stats (lazy-creates the subdoc if missing)
  const gp     = user.getGoalProgress(creditGoal);
  const prevGP = gp.totalSessions;
  gp.totalSessions += 1;
  gp.totalReps     += repetitions;
  gp.avgFormScore   = Math.round(
    (gp.avgFormScore * prevGP + formScore) / (prevGP + 1)
  );

  await user.save();

  return {
    session,
    goal:         creditGoal,
    goalLabel:    GOAL_META[creditGoal]?.label || creditGoal,
    avgFormScore: gp.avgFormScore,
    totalSessions: gp.totalSessions,
  };
}

// ─── POST /api/workouts ───────────────────────────────────────────────────────
exports.createWorkoutSession = async (req, res) => {
  try {
    const result = await recordSession(req.user.id, req.body);
    res.status(201).json(result);
  } catch (err) {
    console.error(err);
    res.status(400).json({ error: err.message || "Could not save workout session." });
  }
};

// ─── GET /api/workouts/history ────────────────────────────────────────────────
exports.getHistory = async (req, res) => {
  try {
    const limit = Math.min(parseInt(req.query.limit) || 20, 100);
    const filter = { userId: req.user.id };
    if (req.query.goal) filter.goal = req.query.goal;

    const sessions = await WorkoutSession.find(filter)
      .sort({ date: -1 })
      .limit(limit)
      .populate("exerciseId", "name key icon goals");

    res.json({ sessions });
  } catch (err) {
    res.status(500).json({ error: "Could not fetch history." });
  }
};

// ─── GET /api/workouts/progress ───────────────────────────────────────────────
exports.getProgress = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ error: "User not found." });

    const sessions = await WorkoutSession.find({ userId: req.user.id }).sort({ date: 1 });

    // ── Weekly chart (last 8 weeks) ──────────────────────────────────────────
    const now   = new Date();
    const weeks = [];
    for (let i = 7; i >= 0; i--) {
      const start = new Date(now);
      start.setDate(now.getDate() - now.getDay() - i * 7);
      start.setHours(0, 0, 0, 0);
      const end = new Date(start);
      end.setDate(start.getDate() + 7);

      const weekSessions = sessions.filter(s => s.date >= start && s.date < end);
      weeks.push({
        weekStart:    start.toISOString().slice(0, 10),
        workouts:     weekSessions.length,
        reps:         weekSessions.reduce((n, s) => n + s.repetitions, 0),
        avgFormScore: weekSessions.length
          ? Math.round(weekSessions.reduce((n, s) => n + s.formScore, 0) / weekSessions.length)
          : 0,
      });
    }

    // ── Personal bests per exercise ──────────────────────────────────────────
    const pbMap = {};
    for (const s of sessions) {
      const key = s.exerciseKey;
      if (!pbMap[key] || s.correctRepetitions > pbMap[key].repetitions) {
        pbMap[key] = {
          exerciseKey:  key,
          repetitions:  s.correctRepetitions,
          formScore:    s.formScore,
        };
      }
    }
    const personalBests = Object.values(pbMap);

    // ── Per-goal stats summary ────────────────────────────────────────────────
    const goalSummaries = (user.goalProgress || []).map(gp => ({
      goal:          gp.goal,
      label:         GOAL_META[gp.goal]?.label || gp.goal,
      icon:          GOAL_META[gp.goal]?.icon  || "🏋️",
      avgFormScore:  gp.avgFormScore,
      totalSessions: gp.totalSessions,
      totalReps:     gp.totalReps,
    }));

    res.json({
      stats:         user.stats,
      goalProgress:  goalSummaries,
      goal:          user.goal || "general_fitness",
      avgFormScore:  user.stats.averageFormScore,
      weeklyProgress: weeks,
      personalBests,
      totalSessions: sessions.length,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Could not fetch progress." });
  }
};

// Export recordSession for use by visionController
exports.recordSession = recordSession;
