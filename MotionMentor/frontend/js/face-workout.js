/**
 * face-workout.js
 * ============================
 * Detects facial landmarks via MediaPipe Tasks API and counts face exercise reps.
 * Supports: eye_blink, smile, mouth_open, lip_pucker, jaw_movement
 *
 * Usage — called from workout.js when exercise.category === "face":
 *
 *   const fw = new FaceWorkout({ videoEl, canvasEl, exerciseKey, targetReps,
 *                                 onRep, onFormUpdate, onFinish });
 *   await fw.start();
 *   fw.pause() / fw.resume();
 *   fw.stop();   // cleans up
 *
 * onRep(reps, correctReps)   — fires each time a rep is completed
 * onFormUpdate(score, msg)   — fires each analysis frame with feedback
 * onFinish(summary)          — fires when targetReps is reached
 */

/* ─── Blendshape thresholds ─────────────────────────────────── */
const EXERCISE_CONFIG = {
  eye_blink: {
    // Both eyes must close together
    detect:    bs => Math.min(bs.eyeBlinkLeft ?? 0, bs.eyeBlinkRight ?? 0),
    openThreshold:  0.25,
    closeThreshold: 0.55,
    feedback: {
      good:   "Good blink! Keep both eyes moving together.",
      hint:   "Close both eyes fully for a complete rep.",
      uneven: "Try to blink both eyes at the same time.",
    },
    evenness: bs => Math.abs((bs.eyeBlinkLeft ?? 0) - (bs.eyeBlinkRight ?? 0)),
    evennessThreshold: 0.25,
  },
  smile: {
    detect:    bs => Math.max(bs.mouthSmileLeft ?? 0, bs.mouthSmileRight ?? 0),
    openThreshold:  0.15,
    closeThreshold: 0.45,
    feedback: {
      good:   "Great smile! Feel the lift in your cheeks.",
      hint:   "Smile wider — lift the corners of your mouth.",
      uneven: "Try to smile evenly on both sides.",
    },
    evenness: bs => Math.abs((bs.mouthSmileLeft ?? 0) - (bs.mouthSmileRight ?? 0)),
    evennessThreshold: 0.20,
  },
  mouth_open: {
    detect:    bs => bs.jawOpen ?? 0,
    openThreshold:  0.15,
    closeThreshold: 0.45,
    feedback: {
      good:   "Nice jaw drop — feel the stretch.",
      hint:   "Open your mouth wider for a full rep.",
      uneven: "Keep your jaw moving straight down.",
    },
    evenness: null,
    evennessThreshold: 0,
  },
  lip_pucker: {
    detect:    bs => bs.mouthPucker ?? 0,
    openThreshold:  0.10,
    closeThreshold: 0.40,
    feedback: {
      good:   "Good pucker! Really squeeze those lip muscles.",
      hint:   "Pucker your lips further for a full rep.",
      uneven: "Keep both sides of your lips even.",
    },
    evenness: null,
    evennessThreshold: 0,
  },
  jaw_movement: {
    detect:    bs => bs.jawOpen ?? 0,
    openThreshold:  0.20,
    closeThreshold: 0.50,
    feedback: {
      good:   "Good jaw movement! Slow and controlled.",
      hint:   "Open your jaw a little more for a full rep.",
      uneven: "Keep the movement slow and symmetrical.",
    },
    evenness: null,
    evennessThreshold: 0,
  },
};
const KEY_TO_EXERCISE = {
  eye_blink:   "eye_blink",
  smile:       "smile",
  mouth_open:  "mouth_open",
  lip_pucker:  "lip_pucker",
  _default:    "mouth_open",
};

/* ─── FaceWorkout class ─────────────────────────────────────── */
class FaceWorkout {
  constructor({ videoEl, canvasEl, exerciseKey, targetReps = 10,
                onRep, onFormUpdate, onFinish }) {
    this.videoEl     = videoEl;
    this.canvasEl    = canvasEl;
    this.exerciseKey = exerciseKey;
    this.targetReps  = targetReps;
    this.onRep        = onRep        || (() => {});
    this.onFormUpdate = onFormUpdate || (() => {});
    this.onFinish     = onFinish     || (() => {});

    const movKey   = KEY_TO_EXERCISE[exerciseKey] || KEY_TO_EXERCISE._default;
    this.config    = EXERCISE_CONFIG[movKey];
    this.movKey    = movKey;

    // Rep state machine
    this.reps        = 0;
    this.correctReps = 0;
    this.inRep       = false;   // true = currently in the "active" phase
    this.formScores  = [];

    this._paused     = false;
    this._running    = false;
    this._detector   = null;
    this._rafId      = null;

    this._ctx = canvasEl?.getContext("2d") || null;
  }

  /* ── Start ─────────────────────────────────────────────────── */
  async start() {
    if (this._running) return;

    // Load MediaPipe Face Landmarker via Tasks API (CDN bundle)
    this._detector = await this._loadDetector();
    this._running  = true;
    this._loop();
  }

  /* ── Pause / resume ────────────────────────────────────────── */
  pause()  { this._paused = true;  }
  resume() { this._paused = false; }

  /* ── Stop ──────────────────────────────────────────────────── */
  stop() {
    this._running = false;
    if (this._rafId) cancelAnimationFrame(this._rafId);
    this._detector?.close?.();
  }

  /* ── Summary ────────────────────────────────────────────────── */
  getSummary() {
    const avgForm = this.formScores.length
      ? Math.round(this.formScores.reduce((a, b) => a + b, 0) / this.formScores.length)
      : 80;
    return {
      reps:         this.reps,
      correctReps:  this.correctReps,
      formScore:    avgForm,
    };
  }

  /* ── Internal: load detector ────────────────────────────────── */
  async _loadDetector() {
    // Dynamically import the MediaPipe Tasks Vision ES module
    // The .mjs bundle is loaded via importmap or dynamic import.
    let FilesetResolverCls, FaceLandmarkerCls;
    try {
      const mp = await import(
        "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/vision_bundle.mjs"
      );
      FilesetResolverCls = mp.FilesetResolver;
      FaceLandmarkerCls  = mp.FaceLandmarker;
    } catch {
      // Fallback: globals may have been set by an inline script tag
      FilesetResolverCls = window.FilesetResolver;
      FaceLandmarkerCls  = window.FaceLandmarker;
    }

    if (!FilesetResolverCls || !FaceLandmarkerCls) {
      throw new Error("MediaPipe Tasks Vision could not be loaded.");
    }

    const vision = await FilesetResolverCls.forVisionTasks(
      "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm"
    );
    const detector = await FaceLandmarkerCls.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath:
          "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task",
        delegate: "GPU",
      },
      runningMode:           "VIDEO",
      numFaces:              1,
      outputFaceBlendshapes: true,
      outputFacialTransformationMatrixes: false,
    });
    return detector;
  }

  /* ── Main detection loop ────────────────────────────────────── */
  _loop() {
    if (!this._running) return;
    this._rafId = requestAnimationFrame(() => this._loop());

    if (this._paused) return;
    const video = this.videoEl;
    if (!video || video.readyState < 2) return;

    const nowMs = performance.now();
    let result;
    try {
      result = this._detector.detectForVideo(video, nowMs);
    } catch {
      return; // detector not ready yet — skip frame
    }

    if (!result?.faceBlendshapes?.length) {
      this._drawOverlay(null, "Move into frame — face not detected.");
      this.onFormUpdate(0, "Move into frame — face not detected.");
      return;
    }

    // Convert blendshapes array to a lookup map
    const bs = {};
    for (const cat of result.faceBlendshapes[0].categories) {
      // camelCase the category names (e.g. "eyeBlinkLeft" → bs.eyeBlinkLeft)
      bs[cat.categoryName] = cat.score;
    }

    // Landmarks for overlay drawing
    const landmarks = result.faceLandmarks?.[0] || null;

    const score = this.config.detect(bs);
    const cfg   = this.config;

    // ── Evenness check ───────────────────────────────────────────
    let isEven = true;
    if (cfg.evenness) {
      isEven = cfg.evenness(bs) < cfg.evennessThreshold;
    }

    // ── Rep state machine ────────────────────────────────────────
    let repCompleted = false;
    let isCorrect    = false;

    if (!this.inRep && score >= cfg.closeThreshold) {
      // Entered active phase
      this.inRep    = true;
      this.repEven  = isEven;
    } else if (this.inRep && score < cfg.openThreshold) {
      // Completed a rep (returned to resting position)
      this.inRep  = false;
      repCompleted = true;
      isCorrect    = this.repEven;
      this.reps++;
      if (isCorrect) this.correctReps++;

      // Form score for this rep
      const repScore = isCorrect ? 100 : 65;
      this.formScores.push(repScore);

      this.onRep(this.reps, this.correctReps);

      if (this.reps >= this.targetReps) {
        this.stop();
        this.onFinish(this.getSummary());
        return;
      }
    }

    // ── Feedback text ────────────────────────────────────────────
    let feedbackText = "";
    let formScore    = 85;

    if (repCompleted) {
      feedbackText = isCorrect ? cfg.feedback.good : cfg.feedback.uneven;
      formScore    = isCorrect ? 100 : 65;
    } else if (this.inRep) {
      feedbackText = isEven ? "Hold it…" : cfg.feedback.uneven;
      formScore    = isEven ? 90 : 60;
    } else {
      feedbackText = cfg.feedback.hint;
      formScore    = 80;
    }

    this.onFormUpdate(formScore, feedbackText);
    this._drawOverlay(landmarks, feedbackText, score, repCompleted);
  }

  /* ── Canvas overlay ─────────────────────────────────────────── */
  _drawOverlay(landmarks, label, score = 0, repFlash = false) {
    const ctx = this._ctx;
    if (!ctx || !this.canvasEl) return;

    const vw = this.videoEl.videoWidth  || 640;
    const vh = this.videoEl.videoHeight || 480;
    this.canvasEl.width  = vw;
    this.canvasEl.height = vh;
    ctx.clearRect(0, 0, vw, vh);

    // Draw face mesh dots
    if (landmarks) {
      ctx.fillStyle = repFlash ? "rgba(53,224,161,0.85)" : "rgba(255,224,0,0.7)";
      for (const lm of landmarks) {
        ctx.beginPath();
        ctx.arc(lm.x * vw, lm.y * vh, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Rep counter pill
    const repText = `REPS: ${this.reps} / ${this.targetReps}`;
    this._pill(ctx, 12, 36, repText, "rgba(20,120,200,0.88)");

    // Correct rep pill
    const corText = `CORRECT: ${this.correctReps}`;
    this._pill(ctx, 12, 76, corText, "rgba(20,160,50,0.88)");

    // Feedback pill
    if (label) {
      ctx.font = "13px 'Inter',system-ui,sans-serif";
      const tw   = ctx.measureText(label).width;
      const px   = vw / 2 - tw / 2 - 13;
      const bg   = score >= this.config.closeThreshold
        ? "rgba(53,224,161,0.88)"
        : "rgba(80,80,80,0.75)";
      this._pill(ctx, px, vh - 20, label, bg);
    }
  }

  /* ── Pill helper ────────────────────────────────────────────── */
  _pill(ctx, x, y, text, bg) {
    ctx.font = "bold 13px 'Inter',system-ui,sans-serif";
    const tw = ctx.measureText(text).width;
    const pw = tw + 26, ph = 26, py = y - ph + 6;
    ctx.beginPath();
    ctx.moveTo(x+5,py); ctx.lineTo(x+pw-5,py);
    ctx.quadraticCurveTo(x+pw,py,x+pw,py+5);
    ctx.lineTo(x+pw,py+ph-5);
    ctx.quadraticCurveTo(x+pw,py+ph,x+pw-5,py+ph);
    ctx.lineTo(x+5,py+ph);
    ctx.quadraticCurveTo(x,py+ph,x,py+ph-5);
    ctx.lineTo(x,py+5);
    ctx.quadraticCurveTo(x,py,x+5,py);
    ctx.closePath();
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.fillText(text, x+13, y);
  }
}

// Expose to workout.js (loaded as a plain <script>, not a module)
window.FaceWorkout = FaceWorkout;
