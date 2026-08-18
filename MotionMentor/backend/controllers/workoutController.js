const WorkoutSession = require("../models/WorkoutSession");
const Exercise = require("../models/Exercise");
const User = require("../models/User");
const { pointsForSession, shouldSuggestProgression, nextLevel } = require("../utils/scoring");

/**
 * Persist a completed workout session and roll the results into the user's
 * aggregate stats + level-progression points. Used both by the vision
 * session-end flow and directly by the /api/workouts POST route.
 */
async function recordSession(userId, payload) {
  const {
    exerciseKey,
    difficulty,
    repetitions = 0,
    correctRepetitions = 0,
    formScore = 0,
    errors = {},
    topError = null,
    durationSeconds = 0,
    plankSeconds = null,
  } = payload;

  const exercise = await Exercise.findOne({ key: exerciseKey });
  if (!exercise) {
    throw new Error(`Unknown exercise key: ${exerciseKey}`);
  }

  const session = await WorkoutSession.create({
    userId,
    exerciseId: exercise._id,
    exerciseKey,
    difficulty,
    repetitions,
    correctRepetitions,
    formScore,
    errors,
    topError,
    durationSeconds,
    plankSeconds,
  });

  const user = await User.findById(userId);
  const earnedPoints = pointsForSession({ formScore, correctRepetitions });

  const prevTotal = user.stats.totalWorkouts;
  const newAvgForm = Math.round(
    (user.stats.averageFormScore * prevTotal + formScore) / (prevTotal + 1)
  );

  user.stats.totalWorkouts += 1;
  user.stats.totalReps += repetitions;
  user.stats.totalDurationSeconds += durationSeconds;
  user.stats.averageFormScore = newAvgForm;
  user.stats.levelPoints += earnedPoints;
  await user.save();

  const readyToProgress = shouldSuggestProgression(user.level, user.stats.levelPoints);

  return {
    session,
    earnedPoints,
    readyToProgress,
    suggestedLevel: readyToProgress ? nextLevel(user.level) : null,
  };
}

exports.createWorkoutSession = async (req, res) => {
  try {
    const result = await recordSession(req.user.id, req.body);
    res.status(201).json(result);
  } catch (err) {
    console.error(err);
    res.status(400).json({ error: err.message || "Could not save workout session." });
  }
};

exports.getHistory = async (req, res) => {
  const limit = Math.min(parseInt(req.query.limit) || 20, 100);
  const sessions = await WorkoutSession.find({ userId: req.user.id })
    .sort({ date: -1 })
    .limit(limit)
    .populate("exerciseId", "name key category");
  res.json({ sessions });
};

exports.getProgress = async (req, res) => {
  const user = await User.findById(req.user.id);
  const sessions = await WorkoutSession.find({ userId: req.user.id }).sort({ date: 1 });

  // Weekly aggregation (last 8 weeks) for a simple bar/line chart.
  const now = new Date();
  const weeks = [];
  for (let i = 7; i >= 0; i--) {
    const start = new Date(now);
    start.setDate(now.getDate() - now.getDay() - i * 7);
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(start.getDate() + 7);

    const weekSessions = sessions.filter((s) => s.date >= start && s.date < end);
    weeks.push({
      weekStart: start.toISOString().slice(0, 10),
      workouts: weekSessions.length,
      reps: weekSessions.reduce((sum, s) => sum + s.repetitions, 0),
      avgFormScore: weekSessions.length
        ? Math.round(weekSessions.reduce((sum, s) => sum + s.formScore, 0) / weekSessions.length)
        : 0,
    });
  }

  // Personal bests per exercise.
  const bestsMap = {};
  for (const s of sessions) {
    const key = s.exerciseKey;
    if (!bestsMap[key] || s.repetitions > bestsMap[key].repetitions) {
      bestsMap[key] = { exerciseKey: key, repetitions: s.repetitions, formScore: s.formScore, date: s.date };
    }
  }

  const readyToProgress = shouldSuggestProgression(user.level, user.stats.levelPoints);

  res.json({
    stats: user.stats,
    level: user.level,
    readyToProgress,
    suggestedLevel: readyToProgress ? nextLevel(user.level) : null,
    weeklyProgress: weeks,
    personalBests: Object.values(bestsMap),
    totalSessions: sessions.length,
  });
};

exports.recordSession = recordSession;
