/**
 * exercises.js
 * Exercises page — shows a flat exercise grid per goal.
 * Calls GET /api/exercises/for-goal/:goal
 */
Auth.requireAuth();

let activeGoal = "general_fitness";
let exercises  = [];

// ─── Init ─────────────────────────────────────────────────────────────────────
async function init() {
  const stored = Auth.getUser();
  activeGoal = stored?.goal || "general_fitness";
  initUserChip();
  setupGoalSelector();
  await loadGoalData();
}

// ─── Goal selector pill row ───────────────────────────────────────────────────
function setupGoalSelector() {
  const wrap = document.getElementById("goal-selector");
  if (!wrap) return;

  const GOALS = [
    { key: "general_fitness",   label: "General Fitness",        icon: "🏃" },
    { key: "weight_management", label: "Weight Management",      icon: "⚡" },
    { key: "strength",          label: "Strength & Muscle",      icon: "💪" },
    { key: "endurance",         label: "Endurance",              icon: "🔥" },
    { key: "flexibility",       label: "Flexibility & Mobility", icon: "🧘" },
    { key: "facial_yoga",       label: "Face Workout",           icon: "😊" },
    { key: "stress_relaxation", label: "Stress & Relaxation",    icon: "🌿" },
  ];

  wrap.innerHTML = GOALS.map(g => `
    <button class="goal-pill ${g.key === activeGoal ? "active" : ""}" data-goal="${g.key}">
      ${g.icon} ${g.label}
    </button>`).join("");

  wrap.querySelectorAll(".goal-pill").forEach(btn => {
    btn.addEventListener("click", async () => {
      wrap.querySelectorAll(".goal-pill").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      activeGoal = btn.dataset.goal;
      await loadGoalData();
    });
  });
}

// ─── Load exercises for active goal ──────────────────────────────────────────
async function loadGoalData() {
  const grid = document.getElementById("exercise-grid");
  if (grid) grid.innerHTML = `<p class="text-muted" style="font-size:.85rem;padding:8px">Loading…</p>`;

  try {
    const data = await apiRequest(`/exercises/for-goal/${activeGoal}`);
    exercises = data.exercises || [];
    renderGrid();
  } catch (err) {
    showToast(err.message, "error");
  }
}

// ─── Render flat grid ─────────────────────────────────────────────────────────
function renderGrid() {
  const grid = document.getElementById("exercise-grid");
  if (!grid) return;

  if (!exercises.length) {
    grid.innerHTML = `<p class="text-muted" style="font-size:.85rem;padding:8px">No exercises found for this goal.</p>`;
    return;
  }

  grid.innerHTML = exercises.map(ex => exerciseCardHTML(ex)).join("");

  grid.querySelectorAll(".exercise-card").forEach(card => {
    card.addEventListener("click", () => {
      window.location.href = `workout.html?exercise=${card.dataset.key}&goal=${activeGoal}`;
    });
  });
}

// ─── Exercise card HTML ───────────────────────────────────────────────────────
function exerciseCardHTML(ex) {
  const t = ex.targets || ex.defaultTargets || {};
  const metaLine = t.reps
    ? `${t.reps} reps · ${t.sets ?? 3} sets`
    : t.seconds
      ? `${t.seconds}s · ${t.sets ?? 3} sets`
      : `${t.sets ?? 3} sets`;

  const muscles = (ex.targetMuscles || []).slice(0, 2).join(", ");

  const mediaHTML = ex.demoAnimation
    ? `<div class="ex-media">
         <img src="${ex.demoAnimation}" alt="${ex.name} demo" class="ex-gif" loading="lazy" />
       </div>`
    : `<div class="ex-icon">${ex.icon || "🏋️"}</div>`;

  return `
    <div class="exercise-card" data-key="${ex.key}">
      ${mediaHTML}
      <div class="ex-info">
        <div class="ex-name">${ex.name}</div>
        <div class="ex-meta">${metaLine}${ex.repBased === false ? " (timed)" : ""}</div>
        ${muscles ? `<div class="ex-muscles">${muscles}</div>` : ""}
      </div>
    </div>`;
}

init();
