Auth.requireAuth();
initUserChip();

const LEVEL_NUM = { beginner: 1, intermediate: 2, advanced: 3 };

async function load() {
  try {
    const [progressData, historyData] = await Promise.all([
      apiRequest("/workouts/progress"),
      apiRequest("/workouts/history?limit=15"),
    ]);

    const { stats, level } = progressData;
    const lvlNum = LEVEL_NUM[level] || 1;
    const lvlClass = ["","l1","l2","l3"][lvlNum];

    const levelEl = document.getElementById("p-level");
    if (levelEl) levelEl.innerHTML = `<span class="level-badge ${lvlClass}">Level ${lvlNum}</span>`;
    setText("p-workouts", stats.totalWorkouts);
    setText("p-form",     stats.averageFormScore ? `${stats.averageFormScore}%` : "—");
    setText("p-reps",     stats.totalReps);

    drawChart(progressData.weeklyProgress || []);
    renderBests(progressData.personalBests || []);
    renderHistory(historyData.sessions || []);
  } catch (err) {
    showToast(err.message, "error");
  }
}

function drawChart(weeks) {
  const canvas = document.getElementById("chart-canvas");
  if (!canvas || !weeks.length) return;
  const ctx    = canvas.getContext("2d");
  const W      = canvas.offsetWidth || 400;
  const H      = canvas.height || 160;
  canvas.width = W;

  const maxW = Math.max(...weeks.map(w => w.workouts), 1);
  const barW = Math.floor(W / weeks.length) - 6;
  const padB = 28;

  ctx.clearRect(0, 0, W, H);

  weeks.forEach((w, i) => {
    const x       = i * (barW + 6) + 3;
    const barH    = ((w.workouts / maxW) * (H - padB - 8)) || 2;
    const y       = H - padB - barH;
    const fillCol = w.workouts ? "rgba(53,224,161,0.7)" : "rgba(255,255,255,0.05)";

    ctx.fillStyle = fillCol;
    ctx.beginPath();
    ctx.roundRect?.(x, y, barW, barH, 3) || ctx.rect(x, y, barW, barH);
    ctx.fill();

    // week label
    ctx.fillStyle = "rgba(255,255,255,0.3)";
    ctx.font      = "10px system-ui";
    ctx.textAlign = "center";
    const label   = w.weekStart?.slice(5) || "";
    ctx.fillText(label, x + barW / 2, H - 6);
  });

  // Form score line
  ctx.beginPath();
  ctx.strokeStyle = "rgba(74,163,255,0.75)";
  ctx.lineWidth   = 2;
  weeks.forEach((w, i) => {
    const x = i * (barW + 6) + 3 + barW / 2;
    const y = H - padB - ((w.avgFormScore / 100) * (H - padB - 8));
    i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  });
  ctx.stroke();

  // Legend
  ctx.fillStyle = "rgba(53,224,161,0.8)";
  ctx.fillRect(8, 8, 10, 8);
  ctx.fillStyle = "rgba(255,255,255,0.5)";
  ctx.font = "10px system-ui"; ctx.textAlign = "left";
  ctx.fillText("Workouts", 22, 16);

  ctx.strokeStyle = "rgba(74,163,255,0.75)"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(W - 80, 12); ctx.lineTo(W - 68, 12); ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,0.5)";
  ctx.fillText("Avg Form", W - 64, 16);
}

function renderBests(bests) {
  const el = document.getElementById("bests-list");
  if (!el) return;
  if (!bests.length) { el.innerHTML = `<p class="text-muted" style="font-size:0.85rem">Complete exercises to see personal bests.</p>`; return; }
  el.innerHTML = bests.map(b => `
    <div class="best-item">
      <span class="name">${b.exerciseKey?.replace(/_/g," ").replace(/\b\w/g,c=>c.toUpperCase()) || b.exerciseKey}</span>
      <span class="val">${b.repetitions} reps · ${b.formScore}%</span>
    </div>`).join("");
}

function renderHistory(sessions) {
  const el = document.getElementById("history-list");
  if (!el) return;
  if (!sessions.length) { el.innerHTML = `<p class="text-muted" style="font-size:0.88rem">No sessions yet.</p>`; return; }
  el.innerHTML = sessions.map(s => {
    const name  = s.exerciseId?.name || s.exerciseKey?.replace(/_/g," ").replace(/\b\w/g,c=>c.toUpperCase()) || "Exercise";
    const date  = new Date(s.date).toLocaleDateString(undefined, { month:"short", day:"numeric" });
    const score = s.formScore ?? 0;
    const col   = score >= 80 ? "var(--accent)" : score >= 60 ? "var(--warn)" : "var(--danger)";
    return `
      <div class="history-item">
        <div>
          <div class="ex-name">${name}</div>
          <div class="ex-meta">${date} · ${s.repetitions} reps · ${s.durationSeconds}s</div>
        </div>
        <span class="score" style="color:${col}">${score}%</span>
      </div>`;
  }).join("");
}

function setText(id, val) {
  const el = document.getElementById(id);
  if (el) el.textContent = val ?? "—";
}

load();
