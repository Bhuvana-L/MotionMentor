/**
 * llm.js
 * Turns STRUCTURED movement-analysis results (never raw video/images) into
 * a short, natural, beginner-friendly coaching sentence via an LLM API.
 *
 * If LLM_API_KEY is not set, or the request fails/times out for any
 * reason, we fall back to a predefined message so the app keeps working
 * without ever blocking the workout session on a network call.
 */

const axios = require("axios");

const FALLBACK_MESSAGES = {
  insufficient_depth: "Try going a little deeper while keeping your form controlled.",
  knees_moving_inward: "Keep your knees pushed outward, in line with your toes.",
  excessive_forward_lean: "Keep your chest lifted and avoid leaning too far forward.",
  uneven_movement: "Try to keep both sides of your body moving evenly.",
  hips_too_high: "Lower your hips so your body forms a straight line.",
  hips_too_low: "Lift your hips slightly to keep your body aligned.",
  poor_body_alignment: "Focus on keeping your body in one straight line.",
  incorrect_knee_position: "Keep your front knee tracking above your ankle.",
  imbalance: "Try to distribute your weight evenly between both sides.",
  excessive_elbow_movement: "Keep your elbow close to your body and steady.",
  incomplete_range_of_motion: "Try to move through the full range of the exercise.",
  uneven_arms: "Try to move both arms together, at the same pace.",
  good_form: "Good form, keep it up!",
  great_rep: "Great repetition!",
};

function fallbackMessage(errorCode) {
  return FALLBACK_MESSAGES[errorCode] || "Keep going and stay focused on your form.";
}

/**
 * @param {Object} params
 * @param {string} params.exercise - e.g. "squat"
 * @param {string} params.errorCode - e.g. "insufficient_depth"
 * @param {string} params.severity - "low" | "moderate" | "high"
 * @param {string} params.difficulty - user's current level
 * @returns {Promise<string>} a short coaching sentence
 */
async function generateCoachingMessage({ exercise, errorCode, severity, difficulty }) {
  const apiKey = process.env.LLM_API_KEY;
  if (!apiKey) {
    return fallbackMessage(errorCode);
  }

  const prompt = [
    `You are a friendly, encouraging fitness coach speaking to a ${difficulty} level user.`,
    `They are performing: ${exercise.replace("_", " ")}.`,
    `A movement-analysis system (not you) detected this specific issue: ${errorCode.replace(/_/g, " ")} (severity: ${severity}).`,
    `Write ONE short, natural, beginner-friendly coaching sentence (max 15 words) telling them how to fix it.`,
    `Do not mention "the system detected" or use technical terms. Do not make medical claims.`,
  ].join(" ");

  try {
    const response = await axios.post(
      process.env.LLM_API_URL || "https://api.anthropic.com/v1/messages",
      {
        model: process.env.LLM_MODEL || "claude-sonnet-4-6",
        max_tokens: 60,
        messages: [{ role: "user", content: prompt }],
      },
      {
        headers: {
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01",
          "content-type": "application/json",
        },
        timeout: 4000,
      }
    );

    const text = response?.data?.content?.find((c) => c.type === "text")?.text;
    return text ? text.trim() : fallbackMessage(errorCode);
  } catch (err) {
    console.warn("[LLM] Falling back to predefined message:", err.message);
    return fallbackMessage(errorCode);
  }
}

module.exports = { generateCoachingMessage, fallbackMessage };
