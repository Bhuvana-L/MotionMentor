/**
 * workout.js – Full workout session orchestrator
 *
 * Flow:
 *  PHASE 1 — Demo card: trainer animates, user reads instructions
 *  PHASE 2 — Live session: split-view trainer ↔ camera,
 *             frame analysis, skeleton drawing, rep counting,
 *             LLM voice coaching, auto-finish
 */
Auth.requireAuth();

/* ── URL params ──────────────────────────────────────────────── */
const params      = new URLSearchParams(window.location.search);
const exerciseKey = params.get("exercise");
const goalParam   = params.get("goal") || null;
if (!exerciseKey) { window.location.href = "exercises.html"; }

const sessionId = `${(Auth.getUser()?.id || "u")}-${Date.now()}`;

/* ── DOM refs ────────────────────────────────────────────────── */
const $ = id => document.getElementById(id);

// Phase 1
const demoCard        = $("demo-card");
const watchDemoBtn    = $("watch-demo-btn");
const enableCamBtn    = $("enable-camera-btn");
const beginBtn        = $("begin-session-btn");
const demoHint        = $("demo-hint");

// Phase 2 — session
const sessionUI       = $("session-ui");
const webcamEl        = $("webcam");
const skeletonCanvas  = $("skeleton-canvas");
const captureCanvas   = $("capture-canvas");
const camPlaceholder  = $("camera-placeholder");
const noPersonNotice  = $("no-person-notice");
const feedbackCaption = $("feedback-caption");
const formBarFill     = $("form-bar-fill");
const trainerErrOvl   = $("trainer-error-overlay");

const skCtx  = skeletonCanvas?.getContext("2d");
const capCtx = captureCanvas?.getContext("2d");

/* ── Trainer ─────────────────────────────────────────────────── */
const trainer = new Trainer({
  speechEl:      $("trainer-speech"),
  stageEl:       $("trainer-stage"),
  voiceToggleEl: $("voice-toggle"),
});/* ── State ───────────────────────────────────────────────────── */
let exercise      = null;
let targets       = null;
let mediaStream   = null;
let analyzeTimer  = null;
let clockTimer    = null;
let elapsed       = 0;
let paused        = false;
let sessionActive = false;
let finishing     = false;
let targetReps    = 10;
let cameraReady   = false;
let demoWatched   = false;

// Non-CV manual tracking
let manualReps    = 0;   // tapped reps for non-CV rep-based exercises
let manualScore   = 85;  // default form score for non-CV sessions (no CV feedback)

// Face workout module instance (only used for category === "face")
let faceWorkout   = null;

/* ════════════════════════════════════════════════════════════════
   PHASE 1 — INIT
════════════════════════════════════════════════════════════════ */
async function init() {
  try {
    const { exercise: ex, targets: t } =
      await apiRequest(`/exercises/${exerciseKey}`);

    exercise = ex;
    targets  = t || ex.defaultTargets ||
               { reps: 10, seconds: 30, sets: 3, restSeconds: 60 };

    // Header
    setText("exercise-title", ex.name);
    // Remove level badge element if still present
    const lvlEl = $("exercise-level");
    if (lvlEl) lvlEl.style.display = "none";

    // Demo card
    setText("demo-title", ex.name);
    setText("demo-instructions", ex.instructions?.[0] || "");

    // Inject GIF/image into the demo panel
    const gifWrap = $("demo-gif-wrap");
    if (gifWrap) {
      if (ex.demoAnimation) {
        gifWrap.innerHTML = `<img src="${ex.demoAnimation}" alt="${ex.name} demo" class="demo-gif-img" />`;
      } else {
        gifWrap.innerHTML = `<div class="demo-gif-placeholder">${ex.icon || "🏋️"}</div>`;
      }
    }

    // Target chip
    const tgt = $("demo-targets");
    if (tgt) {
      const repsVal = ex.repBased
        ? `${targets.reps || 10} reps × ${targets.sets || 3} sets`
        : `${targets.seconds || 30}s × ${targets.sets || 3} sets`;
      tgt.innerHTML = `<span class="demo-target-chip">🎯 ${repsVal}</span>`;
    }

    // Form rules
    const fr = $("demo-form-rules");
    if (fr && ex.formRules?.length) {
      fr.innerHTML = ex.formRules.map(r =>
        `<div class="demo-rule">✓ ${r}</div>`
      ).join("");
    }

    targetReps = ex.repBased
      ? (targets.reps    || 10)
      : (targets.seconds || 30);

    trainer.setExercise(ex.key, ex.name);
    trainer.setState("idle");
    trainer.say(`Let's work on ${ex.name}. Watch the demo first.`);

    // For non-CV exercises, camera is not needed — update UI accordingly
    if (ex.cvSupported === false && ex.category !== "face") {
      if (enableCamBtn) enableCamBtn.style.display = "none";
      if (beginBtn)     beginBtn.disabled = false;
      if (demoHint)     demoHint.textContent = "No camera needed. Click Start when ready.";
    }
    if (ex.category === "face") {
      if (demoHint) demoHint.textContent = "Enable your camera, then click Start. Keep your face in frame.";
    }

    // Inject GIF into the live session panel (left side)
    const sessionGifWrap = $("session-gif-wrap");
    if (sessionGifWrap) {
      if (ex.demoAnimation) {
        sessionGifWrap.innerHTML = `<img src="${ex.demoAnimation}" alt="${ex.name}" class="session-gif-img" />`;
      } else {
        sessionGifWrap.innerHTML = `<div class="session-gif-placeholder">${ex.icon || "🏋️"}</div>`;
      }
    }
  } catch (err) {
    showToast(err.message, "error");
  }
}

/* ── Demo button ─────────────────────────────────────────────── */
watchDemoBtn?.addEventListener("click", async () => {
  watchDemoBtn.disabled = true;
  watchDemoBtn.textContent = "Watching…";
  await trainer.demonstrate(exercise);
  demoWatched = true;
  watchDemoBtn.textContent = "✓ Demo watched";
  _updateBeginBtn();
  if (demoHint) demoHint.textContent = cameraReady
    ? "All set. Click Start!"
    : "Now enable your camera, then start.";});

/* ── Camera button ───────────────────────────────────────────── */
enableCamBtn?.addEventListener("click", enableCamera);

async function enableCamera() {
  enableCamBtn.disabled = true;
  enableCamBtn.textContent = "Requesting…";
  try {
    mediaStream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: "user" },
      audio: false,
    });
    // Attach stream to the session video element
    if (webcamEl)   webcamEl.srcObject    = mediaStream;
    if (camPlaceholder) camPlaceholder.style.display = "none";

    cameraReady = true;
    enableCamBtn.disabled = true;
    enableCamBtn.textContent = "✓ Camera on";
    trainer.say("Camera is on. I can see you.");
    _updateBeginBtn();
    if (demoHint) demoHint.textContent = demoWatched
      ? "All set. Click Start!"
      : "All set — click Start when ready.";
  } catch {
    showToast("Camera access denied. Please allow camera in your browser.", "error");
    enableCamBtn.disabled = false;
    enableCamBtn.textContent = "📷 Enable Camera";
  }
}

function _updateBeginBtn() {
  if (!beginBtn) return;
  // Non-CV non-face exercises (stretches, relaxation) don't need a camera.
  // Face exercises use the face workout module and DO need camera.
  const needsCam = exercise?.cvSupported !== false || exercise?.category === "face";
  beginBtn.disabled = needsCam ? !cameraReady : false;
}

/* ── Begin → go directly to session ─────────────────────────── */
beginBtn?.addEventListener("click", () => {
  const needsCam = exercise?.cvSupported !== false || exercise?.category === "face";
  if (needsCam && !cameraReady) {
    showToast("Enable camera first.", "error");
    return;
  }
  demoCard.classList.add("hidden");
  sessionUI.classList.remove("hidden");
  trainer.say("Let's go!");
  _beginSession();
});

/* ════════════════════════════════════════════════════════════════
   PHASE 2 — LIVE SESSION
════════════════════════════════════════════════════════════════ */
async function _beginSession() {
  if (exercise?.category === "face") {
    // ── Face workout path (MediaPipe Tasks API, browser-side) ──────
    trainer.setState("active");
    await trainer.countdown();
    sessionActive = true;
    _startClock();
    _startFaceSession();

  } else if (exercise?.cvSupported === false) {
    // ── Non-CV guided path (stretches, relaxation) ─────────────────
    trainer.setState("active");
    await trainer.countdown();
    sessionActive = true;
    _startClock();
    _startGuidedSession();

  } else {
    // ── CV path (body exercises via Python/MediaPipe) ───────────────
    try {
      await apiRequest("/vision/session/start", {
        method: "POST",
        body: { sessionId, exercise: exerciseKey },
      });
    } catch (err) {
      showToast("Vision service unavailable — session stats won't be saved.", "info");
    }

    trainer.setState("active");
    await trainer.countdown();

    sessionActive = true;
    _startClock();
    analyzeTimer = setInterval(captureAndAnalyze, 500);
  }
}

/* ── Face workout session (MediaPipe Tasks API, browser-side) ── */
async function _startFaceSession() {
  // Show the face canvas, hide the body-skeleton canvas
  if (skeletonCanvas) skeletonCanvas.style.display = "none";

  const faceCanvas = $("face-canvas");
  if (faceCanvas) faceCanvas.style.display = "block";

  // Update HUD labels
  setText("stat-reps",    `0 / ${targetReps}`);
  setText("stat-correct", 0);
  setText("stat-form",    "—");
  if (feedbackCaption) feedbackCaption.textContent = "Keep your face centred in the camera.";

  if (!window.FaceWorkout) {
    showToast("Face workout module not loaded. Please refresh.", "error");
    return;
  }

  faceWorkout = new FaceWorkout({
    videoEl:     webcamEl,
    canvasEl:    faceCanvas || skeletonCanvas,
    exerciseKey,
    targetReps,

    onRep: (reps, correctReps) => {
      // Keep manualReps in sync so finishSession has the right count
      manualReps = reps;
      manualScore = 85; // updated by onFormUpdate
      setText("stat-reps",    `${reps} / ${targetReps}`);
      setText("stat-correct", correctReps);
      trainer.setState("celebrate");
      trainer.say("Good rep! Keep going.");
      setTimeout(() => { if (sessionActive && !paused) trainer.setState("active"); }, 1200);
    },

    onFormUpdate: (score, msg) => {
      manualScore = score;
      setText("stat-form", `${score}%`);
      if (formBarFill) {
        formBarFill.style.width = `${score}%`;
        formBarFill.style.background =
          score >= 80 ? "var(--accent)" :
          score >= 60 ? "var(--warn)"   : "var(--danger)";
      }
      if (feedbackCaption) feedbackCaption.textContent = msg;
    },

    onFinish: (summary) => {
      manualReps  = summary.reps;
      manualScore = summary.formScore;
      finishSession();
    },
  });

  try {
    await faceWorkout.start();
    trainer.say(`Great — I can see your face. Let's begin ${exercise.name}!`);
  } catch (err) {
    console.error("[FaceWorkout] Failed to start:", err);
    showToast("Face detector failed to load. Check your internet connection.", "error");
    // Fall back to guided tap mode so the session isn't broken
    _startGuidedSession();
  }
}

/* ── Guided session for non-CV exercises ─────────────────────── */
function _startGuidedSession() {  // Show the tap-to-count button for rep-based exercises;
  // time-based exercises auto-finish when the clock hits targetReps seconds.
  const tapBtn = $("tap-rep-btn");

  if (exercise?.repBased) {
    // Rep-based (e.g. facial yoga movements): show tap button
    if (tapBtn) {
      tapBtn.classList.remove("hidden");
      tapBtn.textContent = `Tap each rep  (0 / ${targetReps})`;
      tapBtn.onclick = () => {
        if (!sessionActive || paused) return;
        manualReps++;
        tapBtn.textContent = `Tap each rep  (${manualReps} / ${targetReps})`;
        setText("stat-reps",    `${manualReps} / ${targetReps}`);
        setText("stat-correct", manualReps);

        trainer.setState("celebrate");
        trainer.say("Good rep! Keep going.");
        setTimeout(() => { if (sessionActive && !paused) trainer.setState("active"); }, 1200);

        if (manualReps >= targetReps) finishSession();
      };
    }
    setText("stat-reps",    `0 / ${targetReps}`);
    setText("stat-correct", 0);
    if (feedbackCaption) feedbackCaption.textContent = "Tap the button each time you complete a rep.";
  } else {
    // Time-based (e.g. deep breathing, stretches): auto-finish when timer hits target
    if (tapBtn) tapBtn.classList.add("hidden");
    setText("stat-reps",    `0s / ${targetReps}s`);
    if (feedbackCaption) feedbackCaption.textContent = `Hold for ${targetReps} seconds. Breathe steadily.`;

    // Override the clock to also update the reps display and auto-finish
    const guidedTick = setInterval(() => {
      if (!sessionActive) { clearInterval(guidedTick); return; }
      if (paused) return;
      setText("stat-reps", `${elapsed}s / ${targetReps}s`);
      if (elapsed >= targetReps) {
        clearInterval(guidedTick);
        finishSession();
      }
    }, 1000);
  }

  // Hide camera/skeleton UI — not needed for non-CV exercises
  const camWrap = $("camera-wrap") || $("webcam-container");
  if (camWrap) camWrap.style.display = "none";
  if (noPersonNotice) noPersonNotice.classList.add("hidden");
}

function _startClock() {
  clockTimer = setInterval(() => {
    if (paused) return;
    elapsed++;
    const m = String(Math.floor(elapsed / 60)).padStart(2, "0");
    const s = String(elapsed % 60).padStart(2, "0");
    setText("stat-timer", `${m}:${s}`);
  }, 1000);
}

/* ── Frame capture & analysis ────────────────────────────────── */
async function captureAndAnalyze() {
  if (paused || !sessionActive) return;
  if (!webcamEl || webcamEl.readyState < 2) return;

  const vw = webcamEl.videoWidth  || 640;
  const vh = webcamEl.videoHeight || 480;
  captureCanvas.width  = vw;
  captureCanvas.height = vh;
  capCtx.drawImage(webcamEl, 0, 0, vw, vh);
  const image = captureCanvas.toDataURL("image/jpeg", 0.60);

  try {
    const data = await apiRequest("/vision/analyze-frame", {
      method: "POST",
      body: { sessionId, image, exercise: exerciseKey },
    });
    _handleResult(data);
  } catch { /* silent — vision service may be offline */ }
}

/* ── Handle vision result ────────────────────────────────────── */
function _handleResult(data) {
  if (!data.person_detected) {
    _clearSkeleton();
    noPersonNotice?.classList.remove("hidden");
    return;
  }
  noPersonNotice?.classList.add("hidden");

  const reps         = data.reps          ?? 0;
  const correctReps  = data.correct_reps  ?? 0;
  const formErrors   = data.form_errors   || [];
  const formScore    = data.form_score    ?? 100;
  const repCompleted = data.rep_completed ?? false;

  // Draw full 33-landmark skeleton with form highlights
  drawSkeleton(data.landmarks, formErrors, { correct: correctReps, incorrect: Math.max(0, reps - correctReps) });

  // Rep counters
  const repsLabel = exercise?.repBased
    ? `${reps} / ${targetReps}`
    : `${data.plank_seconds ?? 0}s / ${targetReps}s`;
  setText("stat-reps",    repsLabel);
  setText("stat-correct", correctReps);

  // Form score + bar
  setText("stat-form", `${formScore}%`);
  if (formBarFill) {
    formBarFill.style.width = `${formScore}%`;
    formBarFill.style.background =
      formScore >= 80 ? "var(--accent)" :
      formScore >= 60 ? "var(--warn)"   : "var(--danger)";
  }

  // Feedback text
  if (data.feedback_text) {
    if (feedbackCaption) feedbackCaption.textContent = data.feedback_text;

    if (repCompleted) {
      trainer.setState("celebrate");
      trainer.say(data.feedback_text);
      if (trainerErrOvl) trainerErrOvl.classList.remove("visible");
      setTimeout(() => { if (sessionActive && !paused) trainer.setState("active"); }, 1400);
    } else if (formErrors.length) {
      trainer.setState("warn");
      trainer.say(data.feedback_text);
      if (trainerErrOvl) {
        trainerErrOvl.textContent = `⚠ ${_errorLabel(formErrors[0]?.code)}`;
        trainerErrOvl.classList.add("visible");
        clearTimeout(trainerErrOvl._t);
        trainerErrOvl._t = setTimeout(() => trainerErrOvl.classList.remove("visible"), 3500);
      }
    } else {
      trainer.setState("active");
      trainer.say(data.feedback_text);
      if (trainerErrOvl) trainerErrOvl.classList.remove("visible");
    }
  }

  // Auto-finish
  const doneReps = exercise?.repBased && reps >= targetReps;
  const doneTime = !exercise?.repBased && (data.plank_seconds ?? 0) >= targetReps;
  if (doneReps || doneTime) finishSession();
}

/* ════════════════════════════════════════════════════════════════
   SKELETON DRAWING — MediaPipe 33-landmark full body
   Yellow joints, white bones, orange on error joints,
   error labels + rep counters overlaid exactly like reference.
════════════════════════════════════════════════════════════════ */
const BONES = [
  // Face
  ["left_ear","left_eye"],["left_eye","nose"],
  ["nose","right_eye"],["right_eye","right_ear"],
  // Torso
  ["left_shoulder","right_shoulder"],
  ["left_shoulder","left_hip"],["right_shoulder","right_hip"],
  ["left_hip","right_hip"],
  // Left arm
  ["left_shoulder","left_elbow"],["left_elbow","left_wrist"],
  ["left_wrist","left_pinky"],["left_wrist","left_index"],
  // Right arm
  ["right_shoulder","right_elbow"],["right_elbow","right_wrist"],
  ["right_wrist","right_pinky"],["right_wrist","right_index"],
  // Left leg
  ["left_hip","left_knee"],["left_knee","left_ankle"],
  ["left_ankle","left_heel"],["left_heel","left_foot_index"],["left_ankle","left_foot_index"],
  // Right leg
  ["right_hip","right_knee"],["right_knee","right_ankle"],
  ["right_ankle","right_heel"],["right_heel","right_foot_index"],["right_ankle","right_foot_index"],
];

const MAJOR_JOINTS = new Set([
  "left_shoulder","right_shoulder","left_elbow","right_elbow",
  "left_wrist","right_wrist","left_hip","right_hip",
  "left_knee","right_knee","left_ankle","right_ankle",
]);

const ERROR_JOINT_MAP = {
  insufficient_depth:          ["left_knee","right_knee","left_hip","right_hip"],
  knees_moving_inward:         ["left_knee","right_knee"],
  excessive_forward_lean:      ["left_shoulder","right_shoulder","left_hip","right_hip"],
  uneven_movement:             ["left_knee","right_knee","left_ankle","right_ankle"],
  hips_too_high:               ["left_hip","right_hip"],
  hips_too_low:                ["left_hip","right_hip"],
  poor_body_alignment:         ["left_shoulder","right_shoulder","left_hip","right_hip"],
  incorrect_knee_position:     ["left_knee","right_knee","left_ankle","right_ankle"],
  imbalance:                   ["left_hip","right_hip","left_knee","right_knee"],
  excessive_elbow_movement:    ["left_elbow","right_elbow"],
  incomplete_range_of_motion:  ["left_elbow","right_elbow","left_wrist","right_wrist"],
  uneven_arms:                 ["left_elbow","right_elbow","left_shoulder","right_shoulder"],
};

const ERROR_LABELS = {
  insufficient_depth:          "Go deeper",
  knees_moving_inward:         "Knees caving in",
  excessive_forward_lean:      "Lean too far forward",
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
function _errorLabel(code) { return ERROR_LABELS[code] || code; }

function _clearSkeleton() {
  if (skCtx) skCtx.clearRect(0, 0, skeletonCanvas.width, skeletonCanvas.height);
}

function _pill(ctx, x, y, text, bg) {
  ctx.font = "bold 13px 'Inter',system-ui,sans-serif";
  const tw = ctx.measureText(text).width;
  const pw = tw + 26, ph = 26, px2 = x, py = y - ph + 6;
  // rounded rect
  ctx.beginPath();
  ctx.moveTo(px2+5,py); ctx.lineTo(px2+pw-5,py);
  ctx.quadraticCurveTo(px2+pw,py,px2+pw,py+5);
  ctx.lineTo(px2+pw,py+ph-5);
  ctx.quadraticCurveTo(px2+pw,py+ph,px2+pw-5,py+ph);
  ctx.lineTo(px2+5,py+ph);
  ctx.quadraticCurveTo(px2,py+ph,px2,py+ph-5);
  ctx.lineTo(px2,py+5);
  ctx.quadraticCurveTo(px2,py,px2+5,py);
  ctx.closePath();
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.fillText(text, px2+13, y);
}

function drawSkeleton(landmarks, formErrors = [], repData = {}) {
  if (!skCtx || !landmarks) return;

  const vw = webcamEl.videoWidth  || 640;
  const vh = webcamEl.videoHeight || 480;
  skeletonCanvas.width  = vw;
  skeletonCanvas.height = vh;
  skCtx.clearRect(0, 0, vw, vh);

  const errorJoints = new Set(
    formErrors.flatMap(e => ERROR_JOINT_MAP[e.code] || [])
  );

  const lmPx = name => {
    const l = landmarks[name];
    if (!l || l.visibility < 0.2) return null;
    return { x: l.x * vw, y: l.y * vh };
  };

  // ── Bones ─────────────────────────────────────────────────
  BONES.forEach(([a, b]) => {
    const pa = lmPx(a), pb = lmPx(b);
    if (!pa || !pb) return;
    const hasErr = errorJoints.has(a) || errorJoints.has(b);
    skCtx.beginPath();
    skCtx.moveTo(pa.x, pa.y);
    skCtx.lineTo(pb.x, pb.y);
    skCtx.lineWidth   = hasErr ? 4 : 2.5;
    skCtx.strokeStyle = hasErr ? "rgba(255,140,0,0.95)" : "rgba(255,255,255,0.82)";
    skCtx.lineCap = "round";
    skCtx.stroke();
  });

  // ── Joints ────────────────────────────────────────────────
  Object.entries(landmarks).forEach(([name, lm]) => {
    if (!lm || lm.visibility < 0.25) return;
    const x = lm.x * vw, y = lm.y * vh;
    const hasErr = errorJoints.has(name);

    if (MAJOR_JOINTS.has(name)) {
      // Big yellow filled dot (like reference image)
      const r = hasErr ? 10 : 7;
      skCtx.beginPath();
      skCtx.arc(x, y, r + 2, 0, Math.PI * 2);
      skCtx.fillStyle = hasErr ? "rgba(255,120,0,.5)" : "rgba(255,224,0,.3)";
      skCtx.fill();
      skCtx.beginPath();
      skCtx.arc(x, y, r, 0, Math.PI * 2);
      skCtx.fillStyle   = hasErr ? "#FF8C00" : "#FFE000";
      skCtx.fill();
      skCtx.strokeStyle = hasErr ? "#CC5500" : "#B8A000";
      skCtx.lineWidth   = 1.5;
      skCtx.stroke();
    } else {
      // Minor joint — small white dot
      skCtx.beginPath();
      skCtx.arc(x, y, 3, 0, Math.PI * 2);
      skCtx.fillStyle = "rgba(255,255,255,0.7)";
      skCtx.fill();
    }
  });

  // ── Form error pills on video (left side) ─────────────────
  formErrors.slice(0, 3).forEach((err, i) => {
    const label  = _errorLabel(err.code).toUpperCase();
    const isHigh = err.severity === "high";
    const bg     = isHigh ? "rgba(210,30,30,0.90)" : "rgba(220,100,0,0.88)";
    _pill(skCtx, 12, 36 + i * 38, label, bg);
  });

  // ── CORRECT / INCORRECT counters top-right ─────────────────
  skCtx.font = "bold 14px 'Inter',system-ui,sans-serif";
  const correct   = repData.correct   ?? 0;
  const incorrect = repData.incorrect ?? 0;
  const rightX    = vw - 12;

  const cText = `CORRECT: ${correct}`;
  const iText = `INCORRECT: ${incorrect}`;
  const cW    = skCtx.measureText(cText).width + 22;
  const iW    = skCtx.measureText(iText).width + 22;

  _pill(skCtx, rightX - cW, 36,  cText, "rgba(20,160,50,0.88)");
  _pill(skCtx, rightX - iW, 72,  iText, "rgba(200,30,30,0.88)");
}

/* ════════════════════════════════════════════════════════════════
   CONTROLS
════════════════════════════════════════════════════════════════ */
$("pause-btn")?.addEventListener("click", () => {
  paused = !paused;
  const btn = $("pause-btn");
  if (btn) btn.textContent = paused ? "▶ Resume" : "⏸ Pause";
  trainer.setState(paused ? "paused" : "active");
  trainer.say(paused ? "Paused. Take a breath." : "Let's keep going!");
  // Pause/resume face workout detector if active
  if (faceWorkout) { paused ? faceWorkout.pause() : faceWorkout.resume(); }
});

$("stop-btn")?.addEventListener("click", finishSession);

/* ── Finish session ──────────────────────────────────────────── */
async function finishSession() {
  if (finishing) return;
  finishing = true;
  sessionActive = false;
  clearInterval(analyzeTimer);
  clearInterval(clockTimer);
  trainer.setState("complete");
  trainer.say("Great work! Let's see your results.");

  // Stop face workout detector if running — grab summary first
  let _faceSummarySnapshot = null;
  if (faceWorkout) {
    _faceSummarySnapshot = faceWorkout.getSummary();
    faceWorkout.stop();
    faceWorkout = null;
  }

  if (mediaStream) mediaStream.getTracks().forEach(t => t.stop());

  try {
    let result;

    if (exercise?.category === "face" || exercise?.cvSupported === false) {
      // ── Face / non-CV path: save directly via POST /api/workouts ──

      // For face exercises, get the authoritative summary from the module
      // (handles the case where user hits Finish before onFinish fires)
      const faceSummary = exercise?.category === "face" ? _faceSummarySnapshot : null;

      const reps      = faceSummary ? faceSummary.reps        : (exercise.repBased ? manualReps : 0);
      const correct   = faceSummary ? faceSummary.correctReps : reps;
      const formScore = faceSummary ? faceSummary.formScore   : manualScore;

      result = await apiRequest("/workouts", {
        method: "POST",
        body: {
          exerciseKey,
          goal:               goalParam || exercise?.goals?.[0] || "general_fitness",
          repetitions:        reps,
          correctRepetitions: correct,
          formScore,
          durationSeconds:    elapsed,
          errors:             {},
          topError:           null,
          plankSeconds:       exercise.repBased ? null : elapsed,
        },
      });

      // Augment result so results.js can read the same fields it expects
      // from the CV path (which wraps data under result.summary)
      result.summary = {
        reps,
        correct_reps:      correct,
        form_score:        formScore,
        duration_seconds:  elapsed,
      };
    } else {
      // ── CV path: end the vision session (Python service summarises) ─
      result = await apiRequest("/vision/session/end", {
        method: "POST",
        body: { sessionId, exercise: exerciseKey },
      });
    }

    sessionStorage.setItem("mm_last_result", JSON.stringify({
      ...result,
      exerciseName: exercise?.name,
      goal:         goalParam || exercise?.goals?.[0] || "general_fitness",
    }));
    window.location.href = "results.html";
  } catch (err) {
    showToast(err.message, "error");
    finishing = false;
    sessionActive = true;
  }
}

/* ── Utils ───────────────────────────────────────────────────── */
function setText(id, val) {
  const el = $(id);
  if (el) el.textContent = val ?? "";
}

window.addEventListener("resize", () => trainer.onResize());

init();
