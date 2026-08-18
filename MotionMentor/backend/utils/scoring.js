/**
 * scoring.js
 * Level-progression scoring.
 * Users earn points per session. Once they hit a threshold we surface a
 * "ready to level up" suggestion — never auto-promote.
 *
 * Levels: beginner (1) → intermediate (2) → advanced (3)
 */

const LEVEL_THRESHOLDS = {
  beginner:     100,   // pts needed to suggest → intermediate
  intermediate: 250,   // pts needed to suggest → advanced
  advanced:     null,  // no higher level
};

/** Points earned from a single completed session. Max ~32 pts. */
function pointsForSession({ formScore = 0, correctRepetitions = 0 }) {
  const formPts  = (formScore / 100) * 10;               // 0–10
  const repPts   = Math.min(correctRepetitions, 20) * 1; // 0–20
  const bonus    = 2;                                    // flat per workout
  return Math.round(formPts + repPts + bonus);
}

function shouldSuggestProgression(level, levelPoints) {
  const threshold = LEVEL_THRESHOLDS[level];
  if (!threshold) return false;
  return levelPoints >= threshold;
}

function nextLevel(level) {
  if (level === "beginner")     return "intermediate";
  if (level === "intermediate") return "advanced";
  return null;
}

/** Map text level to numeric for frontend */
const LEVEL_NUM = { beginner: 1, intermediate: 2, advanced: 3 };
const NUM_LEVEL = { 1: "beginner", 2: "intermediate", 3: "advanced" };

module.exports = {
  pointsForSession,
  shouldSuggestProgression,
  nextLevel,
  LEVEL_THRESHOLDS,
  LEVEL_NUM,
  NUM_LEVEL,
};
