const axios = require("axios");
const { generateCoachingMessage } = require("../utils/llm");
const { recordSession } = require("./workoutController");

const VISION_URL = process.env.VISION_SERVICE_URL || "http://127.0.0.1:5001";

exports.startSession = async (req, res) => {
  try {
    const { sessionId, exercise } = req.body;
    const response = await axios.post(`${VISION_URL}/session/start`, {
      session_id: sessionId,
      exercise,
      difficulty: "beginner",
    });
    res.json(response.data);
  } catch (err) {
    // Degrade gracefully — the session will still work, just without CV scoring
    console.warn("[vision] start session failed (degraded mode):", err.message);
    res.json({ ok: true, degraded: true });
  }
};

/**
 * Proxies one webcam frame to the Python CV service. The CV service already
 * returns a fast, predefined feedback_text for immediate display. If a
 * form_errors[] entry was detected AND an LLM key is configured, we
 * additionally ask the LLM to rephrase it more naturally -- this call is
 * fire-and-forget-fast (short timeout) so it never blocks the live loop.
 */
exports.analyzeFrame = async (req, res) => {
  try {
    const { sessionId, image, exercise, difficulty } = req.body;
    const response = await axios.post(`${VISION_URL}/analyze_frame`, {
      session_id: sessionId,
      image,
    });

    const data = response.data;

    if (data.feedback_code && data.form_errors && data.form_errors.length > 0) {
      const worst = data.form_errors[0];
      try {
        data.feedback_text = await generateCoachingMessage({
          exercise: exercise || data.exercise,
          errorCode: data.feedback_code,
          severity: worst.severity || "moderate",
          difficulty: difficulty || "beginner",
        });
      } catch (llmErr) {
        // generateCoachingMessage already falls back internally, so this
        // catch is just an extra safety net -- the predefined text from the
        // vision service (data.feedback_text) remains untouched.
        console.warn("[LLM] coaching generation failed, using vision fallback text.");
      }
    }

    res.json(data);
  } catch (err) {
    console.error("[vision] analyze frame failed:", err.message);
    res.status(502).json({ error: "Computer vision service is unavailable." });
  }
};

exports.endSession = async (req, res) => {
  try {
    const { sessionId, exercise } = req.body;

    let summary;
    try {
      const response = await axios.post(`${VISION_URL}/session/end`, { session_id: sessionId });
      summary = response.data;
    } catch (cvErr) {
      // Python service lost the session (e.g. restarted mid-workout).
      // Build a minimal summary so stats can still be saved.
      console.warn("[vision] session/end failed, saving with fallback stats:", cvErr.message);
      summary = {
        exercise,
        reps:             0,
        correct_reps:     0,
        form_score:       0,
        duration_seconds: 0,
        top_error:        null,
        error_tally:      {},
        plank_seconds:    null,
      };
    }

    const result = await recordSession(req.user.id, {
      exerciseKey:       exercise || summary.exercise,
      repetitions:       summary.reps,
      correctRepetitions:summary.correct_reps,
      formScore:         summary.form_score,
      errors:            summary.error_tally,
      topError:          summary.top_error,
      durationSeconds:   summary.duration_seconds,
      plankSeconds:      summary.plank_seconds,
    });

    res.json({ summary, ...result });
  } catch (err) {
    console.error("[vision] end session failed:", err.message);
    res.status(502).json({ error: "Could not finalize your workout session." });
  }
};
