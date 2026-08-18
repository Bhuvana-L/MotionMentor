Auth.requireAuth();

const LEVEL_NUM = { beginner: 1, intermediate: 2, advanced: 3 };

async function loadDashboard() {
  initUserChip();

  const user = Auth.getUser();
  const firstName = (user?.name || "there").split(" ")[0];
  const el = document.getElementById("greeting-name");
  if (el) el.textContent = firstName;

  try {
    const { stats, level, readyToProgress, suggestedLevel } = await apiRequest("/workouts/progress");

    const lvlNum = LEVEL_NUM[level] || 1;
    const lvlClass = ["", "l1", "l2", "l3"][lvlNum] || "l1";

    const statLevel = document.getElementById("stat-level");
    if (statLevel) statLevel.innerHTML = `<span class="level-badge ${lvlClass}">Level ${lvlNum}</span>`;

    setText("stat-workouts", stats.totalWorkouts);
    setText("stat-form",     stats.averageFormScore ? `${stats.averageFormScore}%` : "—");
    setText("stat-reps",     stats.totalReps);
    setText("stat-points",   `${stats.levelPoints} pts`);

    if (readyToProgress && suggestedLevel) {
      const banner = document.getElementById("progression-banner");
      const msg    = document.getElementById("progression-msg");
      if (banner) {
        banner.classList.add("visible");
        if (msg) msg.textContent = `🎉 You've earned enough points to advance to ${suggestedLevel}!`;

        document.getElementById("accept-progress-btn")?.addEventListener("click", async () => {
          try {
            const res = await apiRequest("/auth/progress-level", {
              method: "POST",
              body: { newLevel: suggestedLevel },
            });
            Auth.setUser(res.user);
            showToast(`Level updated to ${suggestedLevel}!`, "success");
            banner.classList.remove("visible");
            location.reload();
          } catch (err) { showToast(err.message, "error"); }
        });

        document.getElementById("dismiss-progress-btn")?.addEventListener("click", () => {
          banner.classList.remove("visible");
        });
      }
    }
  } catch (err) {
    showToast(err.message, "error");
  }

  try {
    const { sessions } = await apiRequest("/workouts/history?limit=5");
    const list = document.getElementById("history-list");
    if (!sessions?.length) {
      if (list) list.innerHTML = `<p class="text-muted" style="font-size:0.88rem">No sessions yet. <a href="exercises.html" style="color:var(--accent)">Start your first workout →</a></p>`;
      return;
    }
    if (list) {
      list.innerHTML = sessions.map(s => {
        const name = s.exerciseId?.name || s.exerciseKey || "Exercise";
        const date = new Date(s.date).toLocaleDateString(undefined, { month: "short", day: "numeric" });
        const score = s.formScore ?? 0;
        const scoreColor = score >= 80 ? "var(--accent)" : score >= 60 ? "var(--warn)" : "var(--danger)";
        return `
          <div class="history-item">
            <div>
              <div class="ex-name">${name}</div>
              <div class="ex-meta">${date} · ${s.repetitions} reps</div>
            </div>
            <span class="score" style="color:${scoreColor}">${score}% form</span>
          </div>`;
      }).join("");
    }
  } catch (err) { /* silent */ }
}

function setText(id, val) {
  const el = document.getElementById(id);
  if (el) el.textContent = val ?? "—";
}

loadDashboard();
