Auth.requireAuth();

const LEVEL_LABELS = { 1: "Beginner", 2: "Intermediate", 3: "Advanced" };
const LEVEL_CLASS  = { 1: "l1",        2: "l2",           3: "l3" };

let userLevel = 1; // numeric, from stored user
let allExercises = [];
let activeFilter = "all";

async function init() {
  const stored = Auth.getUser();
  const LEVEL_NUM = { beginner: 1, intermediate: 2, advanced: 3 };
  userLevel = stored?.levelNum || LEVEL_NUM[stored?.level] || 1;

  initUserChip();
  renderLevelProgress();
  await loadExercises();
  setupTabs();
}

function renderLevelProgress() {
  // Update the lp-node states
  for (let i = 1; i <= 3; i++) {
    const node = document.getElementById(`lp-${i}`);
    const connector = document.getElementById(`lp-c${i}`);
    if (!node) continue;
    node.classList.remove("done", "current");
    if (i < userLevel)       { node.classList.add("done"); if (connector) connector.classList.add("done"); }
    else if (i === userLevel) node.classList.add("current");
  }
  // Points label from progress endpoint
  apiRequest("/workouts/progress").then(data => {
    const pts = data?.stats?.levelPoints ?? 0;
    const thresholds = { 1: 100, 2: 250 };
    const threshold  = thresholds[userLevel];
    const el = document.getElementById("lp-pts");
    if (el) {
      el.textContent = threshold
        ? `${pts} / ${threshold} pts to Level ${userLevel + 1}`
        : "Max level reached";
    }
  }).catch(() => {});
}

async function loadExercises() {
  try {
    const { exercises } = await apiRequest("/exercises");
    allExercises = exercises;
    renderAll();
  } catch (err) {
    showToast(err.message, "error");
  }
}

function renderAll() {
  [1, 2, 3].forEach(renderLevel);
}

function renderLevel(level) {
  const grid    = document.getElementById(`grid-${level}`);
  const section = document.getElementById(`section-${level}`);
  const lockEl  = document.getElementById(`lock-${level}`);
  if (!grid) return;

  const exercises = allExercises.filter(ex => ex.level === level);
  const locked    = level > userLevel;

  // Show/hide lock notice
  if (lockEl) lockEl.style.display = locked ? "flex" : "none";

  // Show/hide section when a tab filter is active
  if (activeFilter !== "all") {
    section.style.display = activeFilter == level ? "block" : "none";
  } else {
    section.style.display = "block";
  }

  grid.innerHTML = exercises.map(ex => exerciseCardHTML(ex, locked)).join("");

  if (!locked) {
    grid.querySelectorAll(".exercise-card").forEach(card => {
      card.addEventListener("click", () => {
        window.location.href = `workout.html?exercise=${card.dataset.key}`;
      });
    });
  }
}

function exerciseCardHTML(ex, locked) {
  const badgeClass = LEVEL_CLASS[ex.level] || "l1";
  return `
    <div class="exercise-card ${locked ? "locked" : ""}" data-key="${ex.key}">
      <div class="ex-icon">${ex.icon || "🏋️"}</div>
      <div>
        <div class="ex-name">${ex.name}</div>
        <div class="ex-meta">${ex.defaultTargets?.reps ? `${ex.defaultTargets.reps} reps` : `${ex.defaultTargets?.seconds}s`} · ${ex.defaultTargets?.sets ?? 3} sets</div>
        <div class="ex-muscles">${(ex.targetMuscles || []).slice(0, 2).join(", ")}</div>
      </div>
      <span class="level-badge ${badgeClass}" style="margin-top:auto;align-self:flex-start">L${ex.level}</span>
    </div>`;
}

function setupTabs() {
  document.querySelectorAll(".level-tab").forEach(tab => {
    tab.addEventListener("click", () => {
      document.querySelectorAll(".level-tab").forEach(t => t.classList.remove("active"));
      tab.classList.add("active");
      activeFilter = tab.dataset.level;
      renderAll();
    });
  });
}

init();
