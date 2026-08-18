/**
 * workout.js  –  Live exercise session orchestrator
 *
 * Flow:
 *  1. Load exercise data from API
 *  2. Show demo card → trainer animates exercise → user watches
 *  3. User enables camera (getUserMedia)
 *  4. User clicks "Start Exercise"
 *  5. POST /vision/session/start
 *  6. Trainer countdown → begin
 *  7. Every 500ms: capture frame → POST /vision/analyze-frame
 *  8. Draw MediaPipe skeleton overlay on canvas
 *  9. Update HUD (reps, form%, timer, feedback)
 * 10. Auto-finish on target reps/time or user stops
 * 11. POST /vision/session/end → store result → redirect to results.html
 */

Auth.requireAuth();

const params      = new URLSearchParams(window.location.search);
const exerciseKey = params.get("exercise");
if (!exerciseKey) window.location.href = "exercises.html";

const sessionId = `${Auth.getUser().id}-${Date.now()}`;

// DOM refs
const webcamEl       = document.getElementById("webcam");
const skeletonCanvas = document.getElementById("skeleton-canvas");
const captureCanvas  = document.getElementById("capture-canvas");
const skCtx          = skeletonCanvas?.getContext("2d");
const capCtx         = captureCanvas?.getContext("2d");
const camPlaceholder = document.getElementById("camera-placeholder");
const feedbackEl     = document.getElementById("feedback-caption");
const formBarFill    = document.getElementById("form-bar-fill");
const noPerson       = document.getElementById("no-person-notice");

// Trainer
const trainer = new Trainer({
  speechEl:     document.getElementById("trainer-speech"),
  stageEl:      document.getElementById("trainer-stage"),
  voiceToggleEl: document.getElementById("voice-toggle"),
});

// State
let exercise      = null;
let stream        = null;
let analyzeTimer  = null;
let clockTimer    = null;
let elapsed       = 0;
let paused        = false;
let sessionActive = false;
let finishing     = false;
let targetReps    = 10;
let cameraReady   = false;
let demoWatched   = false;

// Human-readable form error labels shown on trainer panel and video overlay
const ERROR_LABEL_MAP = {
  insufficient_depth:          "Go deeper",
  knees_moving_inward:         "Knees caving in",
  excessive_forward_lean:      "Leaning too far forward",
  uneven_movement:             "Uneven sides",
  hips_too_high:               "Hips too high",
  hips_too_low:                "Hips too low",
  poor_body_alignment:         "Body not straight",
  incorrect_knee_position:     "Knee past ankle",
  imbalance:                   "Weight uneven",
  excessive_elbow_movement:    "Elbows drifting",
  incomplete_range_of_motion:  "Full range needed",
  uneven_arms:                 "Arms uneven",
};

// ── Init ─────────────────────────────────────────────────────────
async function init() {
  try {
    const { exercise: ex } = await apiRequest(`/exercises/${exerciseKey}`);
    exercise = ex;

    // Header
    const titleEl = document.getElementById("exercise-title");
    if (titleEl) titleEl.textContent = ex.name;
    const levelEl = document.getElementById("exercise-level");
    if (levelEl) {
      const cls = ["","l1","l2","l3"][ex.level] || "l1";
      levelEl.className = `level-badge ${cls}`;
      levelEl.textContent = `Level ${ex.level}`;
    }

    // Demo card title + instructions preview
    const demoTitle = document.getElementById("demo-title");
    if (demoTitle) demoTitle.textContent = ex.name;
    const demoInst = document.getElementById("demo-instructions");
    if (demoInst) demoInst.textContent = ex.instructions?.[0] || "";

    targetReps = ex.repBased
      ? (ex.defaultTargets?.reps || 10)
      : (ex.defaultTargets?.seconds || 30);

    trainer.setExercise(ex.key);
    trainer.setState("idle");
    trainer.say(`Let's work on ${ex.name}. Watch the demo first.`);
  } catch (err) {
    showToast(err.message, "error");
  }
}

// ── Demo button ──────────────────────────────────────────────────
document.getElementById("watch-demo-btn")?.addEventListener("click", async () => {
  const btn = document.getElementById("watch-demo-btn");
  if (btn) { btn.disabled = true; btn.textContent = "Watching…"; }
  await trainer.demonstrate(exercise);
  demoWatched = true;
  if (btn) { btn.disabled = true; btn.textContent = "✓ Demo watched"; }
  updateBeginBtn();
  const hint = document.getElementById("demo-hint");
  if (hint) hint.textContent = cameraReady
    ? "You're all set. Click Start."
    : "Now enable your camera, then start.";
});

// ── Camera button ────────────────────────────────────────────────
document.getElementById("enable-camera-btn")?.addEventListener("click", enableCamera);

async function enableCamera() {
  const btn = document.getElementById("enable-camera-btn");
  if (btn) { btn.disabled = true; btn.textContent = "Requesting…"; }
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: "user" },
      audio: false,
    });
    webcamEl.srcObject = stream;
    if (camPlaceholder) camPlaceholder.style.display = "none";
    cameraReady = true;
    if (btn) { btn.disabled = true; btn.textContent = "✓ Camera on"; }
    trainer.say("Camera is on. I can see you.");
    updateBeginBtn();
    const hint = document.getElementById("demo-hint");
    if (hint) hint.textContent = demoWatched
      ? "You're all set. Click Start."
      : "Watch the demo first, then start.";
  } catch {
    showToast("Camera access denied. Please allow camera access in your browser.", "error");
    if (btn) { btn.disabled = false; btn.textContent = "📷 Enable Camera"; }
  }
}

function updateBeginBtn() {
  const btn = document.getElementById("begin-session-btn");
  if (btn) btn.disabled = !cameraReady;
}

// ── Start session ────────────────────────────────────────────────
document.getElementById("begin-session-btn")?.addEventListener("click", beginSession);

async function beginSession() {
  if (!cameraReady) { showToast("Please enable your camera first.", "error"); return; }

  // Switch to session UI
  document.getElementById("demo-card").classList.add("hidden");
  document.getElementById("session-ui").classList.remove("hidden");

  try {
    await apiRequest("/vision/session/start", {
      method: "POST",
      body: { sessionId, exercise: exerciseKey },
    });
  } catch (err) {
    showToast(err.message, "error");
    document.getElementById("demo-card").classList.remove("hidden");
    document.getElementById("session-ui").classList.add("hidden");
    return;
  }

  trainer.setState("active");
  await trainer.countdown();

  sessionActive = true;
  startClock();
  analyzeTimer = setInterval(captureAndAnalyze, 500);
}

// ── Clock ────────────────────────────────────────────────────────
function startClock() {
  clockTimer = setInterval(() => {
    if (paused) return;
    elapsed++;
    const m = String(Math.floor(elapsed / 60)).padStart(2, "0");
    const s = String(elapsed % 60).padStart(2, "0");
    setText("stat-timer", `${m}:${s}`);
  }, 1000);
}

// ── Capture & analyse ────────────────────────────────────────────
async function captureAndAnalyze() {
  if (paused || !sessionActive) return;
  if (webcamEl.readyState < 2) return;

  captureCanvas.width  = webcamEl.videoWidth  || 640;
  captureCanvas.height = webcamEl.videoHeight || 480;
  capCtx.drawImage(webcamEl, 0, 0, captureCanvas.width, captureCanvas.height);
  const image = captureCanvas.toDataURL("image/jpeg", 0.6);

  try {
    const data = await apiRequest("/vision/analyze-frame", {
      method: "POST",
      body: { sessionId, image, exercise: exerciseKey },
    });
    handleResult(data);
  } catch {
    // Don't spam — vision service may be offline
  }
}

// ── Handle vision result ─────────────────────────────────────────
function handleResult(data) {
  // No person
  if (!data.person_detected) {
    clearSkeleton();
    noPerson?.classList.remove("hidden");
    return;
  }
  noPerson?.classList.add("hidden");

  // Draw skeleton with form errors highlighted + counters overlaid
  const incorrect = (data.reps ?? 0) - (data.correct_reps ?? 0);
  drawSkeleton(data.landmarks, data.form_errors || [], {
    correct:   data.correct_reps ?? 0,
    incorrect: Math.max(0, incorrect),
  });

  // Rep counter
  const repsLabel = exercise?.repBased
    ? `${data.reps} / ${targetReps}`
    : `${data.plank_seconds ?? 0}s / ${targetReps}s`;
  setText("stat-reps", repsLabel);

  // Form score
  const score = data.form_score ?? 100;
  setText("stat-form", `${score}%`);
  if (formBarFill) {
    formBarFill.style.width      = `${score}%`;
    formBarFill.style.background = score >= 80 ? "var(--accent)" : score >= 60 ? "var(--warn)" : "var(--danger)";
  }

  // Feedback
  const errorOverlay = document.getElementById("trainer-error-overlay");

  if (data.feedback_text) {
    if (feedbackEl) feedbackEl.textContent = data.feedback_text;

    if (data.rep_completed) {
      trainer.setState("celebrate");
      trainer.say(data.feedback_text);
      if (errorOverlay) { errorOverlay.classList.remove("visible"); }
      setTimeout(() => { if (sessionActive && !paused) trainer.setState("active"); }, 1400);
    } else if (data.form_errors?.length) {
      trainer.setState("warn");
      trainer.say(data.feedback_text);
      // Show what's wrong as a label on the trainer
      if (errorOverlay) {
        const label = ERROR_LABEL_MAP[data.form_errors[0]?.code] || data.feedback_text;
        errorOverlay.textContent = `⚠ ${label}`;
        errorOverlay.classList.add("visible");
        clearTimeout(errorOverlay._hideTimer);
        errorOverlay._hideTimer = setTimeout(() => errorOverlay.classList.remove("visible"), 3500);
      }
    } else {
      trainer.setState("active");
      trainer.say(data.feedback_text);
      if (errorOverlay) errorOverlay.classList.remove("visible");
    }
  }

  // Auto-finish
  const donByReps = exercise?.repBased && data.reps >= targetReps;
  const doneByTime = !exercise?.repBased && (data.plank_seconds ?? 0) >= targetReps;
  if (donByReps || doneByTime) finishSession();
}

// ── Skeleton drawing ─────────────────────────────────────────────
// Full MediaPipe 33-landmark connections (matches image reference)
const SKELETON_CONNECTIONS = [
  // Face
  ["left_ear","left_eye"],["left_eye","nose"],["nose","right_eye"],["right_eye","right_ear"],
  // Torso
  ["left_shoulder","right_shoulder"],
  ["left_shoulder","left_hip"],["right_shoulder","right_hip"],["left_hip","right_hip"],
  // Left arm
  ["left_shoulder","left_elbow"],["left_elbow","left_wrist"],
  ["left_wrist","left_pinky"],["left_wrist","left_index"],["left_wrist","left_thumb"],
  // Right arm
  ["right_shoulder","right_elbow"],["right_elbow","right_wrist"],
  ["right_wrist","right_pinky"],["right_wrist","right_index"],["right_wrist","right_thumb"],
  // Left leg
  ["left_hip","left_knee"],["left_knee","left_ankle"],
  ["left_ankle","left_heel"],["left_heel","left_foot_index"],["left_ankle","left_foot_index"],
  // Right leg
  ["right_hip","right_knee"],["right_knee","right_ankle"],
  ["right_ankle","right_heel"],["right_heel","right_foot_index"],["right_ankle","right_foot_index"],
];

// Joint colour groups  (matches image: yellow = major, white = minor)
const JOINT_BIG  = new Set(["left_shoulder","right_shoulder","left_elbow","right_elbow",
  "left_wrist","right_wrist","left_hip","right_hip","left_knee","right_knee",
  "left_ankle","right_ankle"]);
const JOINT_MED  = new Set(["nose","left_ear","right_ear","left_eye","right_eye"]);

// Current form errors from last frame (used to color joints)
let _currentErrors = [];

function clearSkeleton() {
  if (!skCtx) return;
  skCtx.clearRect(0, 0, skeletonCanvas.width, skeletonCanvas.height);
}

/**
 * Draw the full MediaPipe skeleton + form error labels + rep counters
 * directly on the skeleton canvas, exactly like the reference image.
 */
function drawSkeleton(landmarks, formErrors = [], repData = {}) {
  if (!skCtx || !landmarks) return;

  const vw = webcamEl.videoWidth  || 640;
  const vh = webcamEl.videoHeight || 480;
  skeletonCanvas.width  = vw;
  skeletonCanvas.height = vh;
  skCtx.clearRect(0, 0, vw, vh);

  const px = (name) => {
    const lm = landmarks[name];
    if (!lm || lm.visibility < 0.2) return null;
    return { x: lm.x * vw, y: lm.y * vh };
  };

  // ── Bones ─────────────────────────────────────────────────────
  const errorJoints = new Set(
    formErrors.flatMap(e => ERROR_JOINT_MAP[e.code] || [])
  );

  SKELETON_CONNECTIONS.forEach(([a, b]) => {
    const pa = px(a), pb = px(b);
    if (!pa || !pb) return;
    const hasError = errorJoints.has(a) || errorJoints.has(b);
    skCtx.beginPath();
    skCtx.moveTo(pa.x, pa.y);
    skCtx.lineTo(pb.x, pb.y);
    skCtx.lineWidth   = hasError ? 4 : 2.5;
    skCtx.strokeStyle = hasError ? "rgba(245,165,36,0.95)" : "rgba(255,255,255,0.82)";
    skCtx.stroke();
  });

  // ── Joints ────────────────────────────────────────────────────
  Object.entries(landmarks).forEach(([name, lm]) => {
    if (!lm || lm.visibility < 0.25) return;
    const x = lm.x * vw, y = lm.y * vh;
    const hasError = errorJoints.has(name);

    if (JOINT_BIG.has(name)) {
      // Yellow filled dot with dark outline  (like reference image)
      const r = hasError ? 10 : 7;
      skCtx.beginPath();
      skCtx.arc(x, y, r, 0, Math.PI * 2);
      skCtx.fillStyle   = hasError ? "#f5a524" : "#FFE000";
      skCtx.fill();
      skCtx.lineWidth   = 2;
      skCtx.strokeStyle = hasError ? "#c07010" : "#b8a000";
      skCtx.stroke();
    } else if (JOINT_MED.has(name)) {
      skCtx.beginPath();
      skCtx.arc(x, y, 4, 0, Math.PI * 2);
      skCtx.fillStyle = "#fff";
      skCtx.fill();
    }
  });

  // ── Form error labels on the video  (like "BEND FORWARD" in image) ──
  formErrors.forEach((err, i) => {
    const label    = ERROR_LABEL_MAP[err.code] || err.code;
    const isHigh   = err.severity === "high";
    const bgColor  = isHigh ? "rgba(220,30,30,0.88)" : "rgba(245,165,36,0.88)";
    const yPos     = 28 + i * 38;

    // pill background
    const textW = skCtx.measureText(label.toUpperCase()).width + 24;
    skCtx.font      = "bold 14px 'Inter', system-ui, sans-serif";
    const measured  = skCtx.measureText(label.toUpperCase()).width;
    const pillW     = measured + 28;
    const pillH     = 26;
    const pillX     = 12;
    const pillY     = yPos - pillH + 6;

    skCtx.fillStyle = bgColor;
    roundRect(skCtx, pillX, pillY, pillW, pillH, 5);
    skCtx.fill();

    skCtx.fillStyle = "#fff";
    skCtx.font      = "bold 13px 'Inter', system-ui, sans-serif";
    skCtx.fillText(label.toUpperCase(), pillX + 14, yPos);
  });

  // ── CORRECT / INCORRECT counters top-right (like image) ────────
  if (repData.correct !== undefined) {
    const correct   = repData.correct   ?? 0;
    const incorrect = repData.incorrect ?? 0;
    const rightX    = vw - 14;

    // CORRECT
    const cText  = `CORRECT:  ${correct}`;
    skCtx.font   = "bold 15px 'Inter', system-ui, sans-serif";
    const cW     = skCtx.measureText(cText).width + 20;
    skCtx.fillStyle = "rgba(30,170,60,0.88)";
    roundRect(skCtx, rightX - cW, 12, cW, 28, 5);
    skCtx.fill();
    skCtx.fillStyle = "#fff";
    skCtx.fillText(cText, rightX - cW + 10, 31);

    // INCORRECT
    const iText  = `INCORRECT: ${incorrect}`;
    const iW     = skCtx.measureText(iText).width + 20;
    skCtx.fillStyle = "rgba(200,30,30,0.88)";
    roundRect(skCtx, rightX - iW, 46, iW, 28, 5);
    skCtx.fill();
    skCtx.fillStyle = "#fff";
    skCtx.fillText(iText, rightX - iW + 10, 65);
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

// Map error codes → joints to highlight in orange
const ERROR_JOINT_MAP = {
  insufficient_depth:         ["left_knee","right_knee","left_hip","right_hip"],
  knees_moving_inward:        ["left_knee","right_knee"],
  excessive_forward_lean:     ["left_shoulder","right_shoulder","left_hip","right_hip"],
  uneven_movement:            ["left_knee","right_knee","left_ankle","right_ankle"],
  hips_too_high:              ["left_hip","right_hip"],
  hips_too_low:               ["left_hip","right_hip"],
  poor_body_alignment:        ["left_shoulder","right_shoulder","left_hip","right_hip"],
  incorrect_knee_position:    ["left_knee","right_knee","left_ankle","right_ankle"],
  imbalance:                  ["left_hip","right_hip","left_knee","right_knee"],
  excessive_elbow_movement:   ["left_elbow","right_elbow"],
  incomplete_range_of_motion: ["left_elbow","right_elbow","left_wrist","right_wrist"],
  uneven_arms:                ["left_elbow","right_elbow","left_shoulder","right_shoulder"],
};

// ── Pause / Stop ─────────────────────────────────────────────────
document.getElementById("pause-btn")?.addEventListener("click", () => {
  paused = !paused;
  const btn = document.getElementById("pause-btn");
  if (btn) btn.textContent = paused ? "▶ Resume" : "⏸ Pause";
  trainer.setState(paused ? "paused" : "active");
  trainer.say(paused ? "Paused. Take a breath." : "Let's keep going!");
});

document.getElementById("stop-btn")?.addEventListener("click", finishSession);

// ── Finish session ───────────────────────────────────────────────
async function finishSession() {
  if (finishing) return;
  finishing = true;
  sessionActive = false;
  clearInterval(analyzeTimer);
  clearInterval(clockTimer);
  trainer.setState("complete");
  trainer.say("Great work! Let's see your results.");

  if (stream) stream.getTracks().forEach(t => t.stop());

  try {
    const result = await apiRequest("/vision/session/end", {
      method: "POST",
      body: { sessionId, exercise: exerciseKey },
    });
    sessionStorage.setItem("mm_last_result", JSON.stringify({
      ...result,
      exerciseName: exercise?.name,
      exerciseLevel: exercise?.level,
    }));
    window.location.href = "results.html";
  } catch (err) {
    showToast(err.message, "error");
    finishing = false;
    sessionActive = true;
  }
}

// ── Utils ────────────────────────────────────────────────────────
function setText(id, val) {
  const el = document.getElementById(id);
  if (el) el.textContent = val ?? "";
}

init();

// ── Resize trainer canvas to fill stage ──────────────────────────
function resizeTrainerCanvas() {
  const stage  = document.getElementById("trainer-stage");
  const canvas = document.getElementById("trainer-canvas");
  if (!stage || !canvas) return;
  const rect = stage.getBoundingClientRect();
  if (rect.width > 0 && rect.height > 0) {
    canvas.width  = Math.round(rect.width);
    canvas.height = Math.round(rect.height);
  }
}
if (typeof ResizeObserver !== "undefined") {
  new ResizeObserver(resizeTrainerCanvas).observe(
    document.getElementById("trainer-stage") || document.body
  );
}
window.addEventListener("resize", resizeTrainerCanvas);
setTimeout(resizeTrainerCanvas, 100);

