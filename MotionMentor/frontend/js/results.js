Auth.requireAuth();
initUserChip?.();

const ERROR_LABELS = {
  insufficient_depth:     "Insufficient depth",
  knees_moving_inward:    "Knees moving inward (valgus)",
  excessive_forward_lean: "Excessive forward lean",
  uneven_movement:        "Uneven / asymmetric movement",
  hips_too_high:          "Hips too high",
  hips_too_low:           "Hips too low",
  poor_body_alignment:    "Poor body alignment",
  incorrect_knee_position:"Incorrect knee position",
  imbalance:              "Balance issue detected",
  excessive_elbow_movement:"Elbows drifting outward",
  incomplete_range_of_motion: "Incomplete range of motion",
  uneven_arms:            "Arms moving unevenly",
};
const ERROR_SUGGESTIONS = {
  insufficient_depth:     "Focus on lowering further. Think about sitting back rather than down.",
  knees_moving_inward:    "Push your knees outward to align with your pinky toes.",
  excessive_forward_lean: "Keep your chest up and core braced throughout the movement.",
  uneven_movement:        "Slow down and focus on both sides moving at the same speed.",
  hips_too_high:          "Drop your hips so your body forms a straight line.",
  hips_too_low:           "Lift your hips slightly to keep your body in a straight line.",
  poor_body_alignment:    "Engage your core to maintain a straight line head to heels.",
  incorrect_knee_position:"Keep your front knee directly above your ankle.",
  imbalance:              "Slow down and focus on equal weight distribution.",
  excessive_elbow_movement:"Pin your elbows to your sides throughout the curl.",
  incomplete_range_of_motion:"Complete the full movement from bottom to top on every rep.",
  uneven_arms:            "Focus on both arms moving together at the same speed.",
};

function render() {
  const raw = sessionStorage.getItem("mm_last_result");
  if (!raw) { window.location.href = "dashboard.html"; return; }
  sessionStorage.removeItem("mm_last_result");

  let d;
  try { d = JSON.parse(raw); } catch { window.location.href = "dashboard.html"; return; }

  const summary = d.summary || d;
  const form    = summary.form_score   ?? summary.formScore   ?? 0;
  const reps    = summary.reps         ?? summary.repetitions ?? 0;
  const correct = summary.correct_reps ?? summary.correctRepetitions ?? 0;
  const dur     = summary.duration_seconds ?? summary.durationSeconds ?? 0;
  const topErr  = summary.top_error    ?? summary.topError;

  // Score ring colour
  const ring = document.getElementById("score-ring");
  if (ring) {
    ring.textContent = `${form}%`;
    ring.style.borderColor = form >= 80 ? "var(--accent)" : form >= 60 ? "var(--warn)" : "var(--danger)";
    ring.style.color       = form >= 80 ? "var(--accent)" : form >= 60 ? "var(--warn)" : "var(--danger)";
  }

  setText("result-exercise", d.exerciseName || "Exercise");
  setText("result-meta", d.exerciseLevel ? `Level ${d.exerciseLevel}` : "");
  setText("r-reps",     reps);
  setText("r-correct",  correct);
  setText("r-form",     `${form}%`);
  setText("r-duration", dur < 60 ? `${dur}s` : `${Math.floor(dur/60)}m ${dur%60}s`);

  if (topErr && ERROR_LABELS[topErr]) {
    document.getElementById("error-card")?.classList.remove("hidden");
    setText("error-label",      ERROR_LABELS[topErr]);
    setText("error-suggestion", ERROR_SUGGESTIONS[topErr] || "");
  }

  if (d.readyToProgress && d.suggestedLevel) {
    document.getElementById("progression-card")?.classList.remove("hidden");
    setText("progression-text", `You've earned enough points to advance to ${d.suggestedLevel}. Ready to level up?`);
    document.getElementById("level-up-btn")?.addEventListener("click", async () => {
      try {
        const res = await apiRequest("/auth/progress-level", {
          method: "POST",
          body: { newLevel: d.suggestedLevel },
        });
        Auth.setUser(res.user);
        showToast(`Level updated to ${d.suggestedLevel}!`, "success");
        document.getElementById("progression-card")?.classList.add("hidden");
      } catch (err) { showToast(err.message, "error"); }
    });
  }
}

function setText(id, val) {
  const el = document.getElementById(id);
  if (el) el.textContent = val ?? "";
}

render();
