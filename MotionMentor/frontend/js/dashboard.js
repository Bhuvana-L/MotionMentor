/**
 * dashboard.js
 * Loads global stats + per-goal activity summary.
 */
Auth.requireAuth();

async function loadDashboard() {
  initUserChip();

  const user      = Auth.getUser();
  const firstName = (user?.name || "there").split(" ")[0];
  const el        = document.getElementById("greeting-name");
  if (el) el.textContent = firstName;

  try {
    const data = await apiRequest("/workouts/progress");
    const { stats, goalProgress } = data;

    // ── Global stats ──────────────────────────────────────────────────────────
    setText("stat-workouts", stats.totalWorkouts  ?? 0);
    setText("stat-form",     stats.averageFormScore ? `${stats.averageFormScore}%` : "—");
    setText("stat-reps",     stats.totalReps       ?? 0);

    // ── Per-goal summary cards ────────────────────────────────────────────────
    const goalGrid = document.getElementById("goal-progress-grid");
    if (goalGrid && goalProgress?.length) {
      goalGrid.innerHTML = goalProgress.map(gp => `
        <div class="goal-progress-card">
          <div class="gpc-header">
            <span class="gpc-icon">${gp.icon}</span>
            <span class="gpc-label">${gp.label}</span>
          </div>
          <div class="gpc-meta">
            avg form ${gp.avgFormScore}%
            · ${gp.totalSessions} session${gp.totalSessions !== 1 ? "s" : ""}
            · ${gp.totalReps} reps
          </div>
        </div>`).join("");
    }

  } catch (err) {
    showToast(err.message, "error");
  }

  // ── Recent sessions ───────────────────────────────────────────────────────
  try {
    const { sessions } = await apiRequest("/workouts/history?limit=5");
    const list = document.getElementById("history-list");
    if (!sessions?.length) {
      if (list) list.innerHTML =
        `<p class="text-muted" style="font-size:.88rem">No sessions yet.
          <a href="exercises.html" style="color:var(--accent)">Start your first workout →</a></p>`;
      return;
    }
    if (list) {
      list.innerHTML = sessions.map(s => {
        const name  = s.exerciseId?.name || s.exerciseKey || "Exercise";
        const date  = new Date(s.date).toLocaleDateString(undefined, { month: "short", day: "numeric" });
        const score = s.formScore ?? 0;
        const scoreColor = score >= 80 ? "var(--accent)" : score >= 60 ? "var(--warn)" : "var(--danger)";
        return `
          <div class="history-item">
            <div>
              <div class="ex-name">${name}</div>
              <div class="ex-meta">${date} · ${s.repetitions} reps · ${s.goal?.replace(/_/g," ") || ""}</div>
            </div>
            <span class="score" style="color:${scoreColor}">${score}% form</span>
          </div>`;
      }).join("");
    }
  } catch (err) {
    showToast(err.message, "error");
  }
}

function setText(id, val) {
  const el = document.getElementById(id);
  if (el) el.textContent = val ?? "—";
}

loadDashboard();
