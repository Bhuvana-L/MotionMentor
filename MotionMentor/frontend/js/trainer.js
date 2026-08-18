/**
 * trainer.js  –  Canvas-rendered animated human trainer
 *
 * Draws a proper human figure on a <canvas>:
 *   - Head with face (eyes, expression)
 *   - Neck, rounded shoulders
 *   - Torso with chest/waist fill
 *   - Upper arms + forearms (rounded caps)
 *   - Thighs + shins (rounded caps)
 *   - Feet
 *
 * Per-exercise pose keyframes are smoothly lerped each frame using
 * requestAnimationFrame so the figure continuously animates the full
 * rep cycle — squat, push-up, lunge, curl, etc.
 *
 * During live session the trainer colour changes on form errors
 * and the speech bubble shows real-time coaching cues.
 *
 * Voice: Web Speech API, with 4-second per-phrase cooldown.
 */

/* ─────────────────────────────────────────────────────────────────
   COLOUR PALETTE
───────────────────────────────────────────────────────────────── */
const COLORS = {
  skin:       "#F5C5A3",
  skinDark:   "#C68C68",
  hair:       "#3B2A1A",
  shirt:      "#35e0a1",
  shirtDark:  "#1db87a",
  pants:      "#2a3f6e",
  pantsDark:  "#1a2a50",
  shoes:      "#1a1a2e",
  // state overrides
  warn:       "#f5a524",
  celebrate:  "#4aa3ff",
};

/* ─────────────────────────────────────────────────────────────────
   JOINT KEY  (all coords normalised 0–1 in a 1×1.5 canvas space)
   head, neck, lShoulder, rShoulder, lElbow, rElbow, lWrist, rWrist,
   lHip, rHip, lKnee, rKnee, lAnkle, rAnkle
───────────────────────────────────────────────────────────────── */
const STAND = {
  head:      {x:0.50, y:0.06},
  neck:      {x:0.50, y:0.14},
  lShoulder: {x:0.35, y:0.19},
  rShoulder: {x:0.65, y:0.19},
  lElbow:    {x:0.28, y:0.36},
  rElbow:    {x:0.72, y:0.36},
  lWrist:    {x:0.24, y:0.53},
  rWrist:    {x:0.76, y:0.53},
  lHip:      {x:0.40, y:0.52},
  rHip:      {x:0.60, y:0.52},
  lKnee:     {x:0.39, y:0.72},
  rKnee:     {x:0.61, y:0.72},
  lAnkle:    {x:0.38, y:0.92},
  rAnkle:    {x:0.62, y:0.92},
};

/* Named pose library  ─────────────────────────────────────────── */
const POSES = {
  stand: STAND,

  squat_down: {
    head:      {x:0.50, y:0.20},
    neck:      {x:0.50, y:0.27},
    lShoulder: {x:0.35, y:0.32},
    rShoulder: {x:0.65, y:0.32},
    lElbow:    {x:0.28, y:0.43},
    rElbow:    {x:0.72, y:0.43},
    lWrist:    {x:0.26, y:0.55},
    rWrist:    {x:0.74, y:0.55},
    lHip:      {x:0.38, y:0.60},
    rHip:      {x:0.62, y:0.60},
    lKnee:     {x:0.26, y:0.72},
    rKnee:     {x:0.74, y:0.72},
    lAnkle:    {x:0.22, y:0.92},
    rAnkle:    {x:0.78, y:0.92},
  },

  pushup_up: {
    head:      {x:0.50, y:0.18},
    neck:      {x:0.50, y:0.24},
    lShoulder: {x:0.34, y:0.26},
    rShoulder: {x:0.66, y:0.26},
    lElbow:    {x:0.24, y:0.36},
    rElbow:    {x:0.76, y:0.36},
    lWrist:    {x:0.17, y:0.48},
    rWrist:    {x:0.83, y:0.48},
    lHip:      {x:0.40, y:0.47},
    rHip:      {x:0.60, y:0.47},
    lKnee:     {x:0.40, y:0.66},
    rKnee:     {x:0.60, y:0.66},
    lAnkle:    {x:0.40, y:0.88},
    rAnkle:    {x:0.60, y:0.88},
  },

  pushup_down: {
    head:      {x:0.50, y:0.22},
    neck:      {x:0.50, y:0.28},
    lShoulder: {x:0.34, y:0.30},
    rShoulder: {x:0.66, y:0.30},
    lElbow:    {x:0.22, y:0.38},
    rElbow:    {x:0.78, y:0.38},
    lWrist:    {x:0.15, y:0.44},
    rWrist:    {x:0.85, y:0.44},
    lHip:      {x:0.40, y:0.49},
    rHip:      {x:0.60, y:0.49},
    lKnee:     {x:0.40, y:0.68},
    rKnee:     {x:0.60, y:0.68},
    lAnkle:    {x:0.40, y:0.90},
    rAnkle:    {x:0.60, y:0.90},
  },

  lunge_down: {
    head:      {x:0.50, y:0.08},
    neck:      {x:0.50, y:0.15},
    lShoulder: {x:0.36, y:0.21},
    rShoulder: {x:0.64, y:0.21},
    lElbow:    {x:0.30, y:0.37},
    rElbow:    {x:0.70, y:0.37},
    lWrist:    {x:0.26, y:0.54},
    rWrist:    {x:0.74, y:0.54},
    lHip:      {x:0.42, y:0.52},
    rHip:      {x:0.58, y:0.52},
    lKnee:     {x:0.33, y:0.68},
    rKnee:     {x:0.68, y:0.78},
    lAnkle:    {x:0.29, y:0.92},
    rAnkle:    {x:0.74, y:0.94},
  },

  curl_up: {
    head:      {x:0.50, y:0.06},
    neck:      {x:0.50, y:0.14},
    lShoulder: {x:0.35, y:0.19},
    rShoulder: {x:0.65, y:0.19},
    lElbow:    {x:0.30, y:0.35},
    rElbow:    {x:0.70, y:0.35},
    lWrist:    {x:0.36, y:0.22},
    rWrist:    {x:0.64, y:0.22},
    lHip:      {x:0.40, y:0.52},
    rHip:      {x:0.60, y:0.52},
    lKnee:     {x:0.39, y:0.72},
    rKnee:     {x:0.61, y:0.72},
    lAnkle:    {x:0.38, y:0.92},
    rAnkle:    {x:0.62, y:0.92},
  },

  press_up: {
    head:      {x:0.50, y:0.06},
    neck:      {x:0.50, y:0.14},
    lShoulder: {x:0.35, y:0.19},
    rShoulder: {x:0.65, y:0.19},
    lElbow:    {x:0.28, y:0.13},
    rElbow:    {x:0.72, y:0.13},
    lWrist:    {x:0.27, y:0.03},
    rWrist:    {x:0.73, y:0.03},
    lHip:      {x:0.40, y:0.52},
    rHip:      {x:0.60, y:0.52},
    lKnee:     {x:0.39, y:0.72},
    rKnee:     {x:0.61, y:0.72},
    lAnkle:    {x:0.38, y:0.92},
    rAnkle:    {x:0.62, y:0.92},
  },

  jack_open: {
    head:      {x:0.50, y:0.06},
    neck:      {x:0.50, y:0.14},
    lShoulder: {x:0.35, y:0.19},
    rShoulder: {x:0.65, y:0.19},
    lElbow:    {x:0.18, y:0.10},
    rElbow:    {x:0.82, y:0.10},
    lWrist:    {x:0.08, y:0.04},
    rWrist:    {x:0.92, y:0.04},
    lHip:      {x:0.40, y:0.52},
    rHip:      {x:0.60, y:0.52},
    lKnee:     {x:0.28, y:0.72},
    rKnee:     {x:0.72, y:0.72},
    lAnkle:    {x:0.18, y:0.92},
    rAnkle:    {x:0.82, y:0.92},
  },

  plank_pose: {
    head:      {x:0.18, y:0.22},
    neck:      {x:0.24, y:0.28},
    lShoulder: {x:0.30, y:0.31},
    rShoulder: {x:0.30, y:0.31},
    lElbow:    {x:0.22, y:0.42},
    rElbow:    {x:0.38, y:0.42},
    lWrist:    {x:0.14, y:0.52},
    rWrist:    {x:0.46, y:0.52},
    lHip:      {x:0.58, y:0.36},
    rHip:      {x:0.58, y:0.36},
    lKnee:     {x:0.72, y:0.42},
    rKnee:     {x:0.72, y:0.42},
    lAnkle:    {x:0.86, y:0.48},
    rAnkle:    {x:0.86, y:0.48},
  },

  glute_bridge_up: {
    head:      {x:0.50, y:0.88},
    neck:      {x:0.50, y:0.82},
    lShoulder: {x:0.35, y:0.78},
    rShoulder: {x:0.65, y:0.78},
    lElbow:    {x:0.22, y:0.78},
    rElbow:    {x:0.78, y:0.78},
    lWrist:    {x:0.15, y:0.88},
    rWrist:    {x:0.85, y:0.88},
    lHip:      {x:0.40, y:0.54},
    rHip:      {x:0.60, y:0.54},
    lKnee:     {x:0.32, y:0.40},
    rKnee:     {x:0.68, y:0.40},
    lAnkle:    {x:0.28, y:0.60},
    rAnkle:    {x:0.72, y:0.60},
  },

  high_knee_l: {
    head:      {x:0.50, y:0.06},
    neck:      {x:0.50, y:0.14},
    lShoulder: {x:0.35, y:0.19},
    rShoulder: {x:0.65, y:0.19},
    lElbow:    {x:0.68, y:0.30},
    rElbow:    {x:0.32, y:0.30},
    lWrist:    {x:0.74, y:0.20},
    rWrist:    {x:0.26, y:0.20},
    lHip:      {x:0.40, y:0.52},
    rHip:      {x:0.60, y:0.52},
    lKnee:     {x:0.37, y:0.38},
    rKnee:     {x:0.61, y:0.72},
    lAnkle:    {x:0.38, y:0.34},
    rAnkle:    {x:0.62, y:0.92},
  },

  high_knee_r: {
    head:      {x:0.50, y:0.06},
    neck:      {x:0.50, y:0.14},
    lShoulder: {x:0.35, y:0.19},
    rShoulder: {x:0.65, y:0.19},
    lElbow:    {x:0.32, y:0.30},
    rElbow:    {x:0.68, y:0.30},
    lWrist:    {x:0.26, y:0.20},
    rWrist:    {x:0.74, y:0.20},
    lHip:      {x:0.40, y:0.52},
    rHip:      {x:0.60, y:0.52},
    lKnee:     {x:0.39, y:0.72},
    rKnee:     {x:0.63, y:0.38},
    lAnkle:    {x:0.38, y:0.92},
    rAnkle:    {x:0.62, y:0.34},
  },

  mountain_climber_l: {
    head:      {x:0.18, y:0.22},
    neck:      {x:0.24, y:0.28},
    lShoulder: {x:0.30, y:0.31},
    rShoulder: {x:0.30, y:0.31},
    lElbow:    {x:0.22, y:0.42},
    rElbow:    {x:0.38, y:0.42},
    lWrist:    {x:0.14, y:0.52},
    rWrist:    {x:0.46, y:0.52},
    lHip:      {x:0.58, y:0.36},
    rHip:      {x:0.58, y:0.36},
    lKnee:     {x:0.47, y:0.42},
    rKnee:     {x:0.72, y:0.42},
    lAnkle:    {x:0.42, y:0.36},
    rAnkle:    {x:0.86, y:0.48},
  },

  wall_sit: {
    head:      {x:0.50, y:0.06},
    neck:      {x:0.50, y:0.14},
    lShoulder: {x:0.35, y:0.19},
    rShoulder: {x:0.65, y:0.19},
    lElbow:    {x:0.25, y:0.35},
    rElbow:    {x:0.75, y:0.35},
    lWrist:    {x:0.20, y:0.52},
    rWrist:    {x:0.80, y:0.52},
    lHip:      {x:0.38, y:0.55},
    rHip:      {x:0.62, y:0.55},
    lKnee:     {x:0.24, y:0.72},
    rKnee:     {x:0.76, y:0.72},
    lAnkle:    {x:0.24, y:0.92},
    rAnkle:    {x:0.76, y:0.92},
  },

  calf_raise_up: {
    head:      {x:0.50, y:0.04},
    neck:      {x:0.50, y:0.12},
    lShoulder: {x:0.35, y:0.17},
    rShoulder: {x:0.65, y:0.17},
    lElbow:    {x:0.28, y:0.34},
    rElbow:    {x:0.72, y:0.34},
    lWrist:    {x:0.24, y:0.51},
    rWrist:    {x:0.76, y:0.51},
    lHip:      {x:0.40, y:0.50},
    rHip:      {x:0.60, y:0.50},
    lKnee:     {x:0.39, y:0.70},
    rKnee:     {x:0.61, y:0.70},
    lAnkle:    {x:0.38, y:0.86},
    rAnkle:    {x:0.62, y:0.86},
  },

  burpee_jump: {
    head:      {x:0.50, y:0.02},
    neck:      {x:0.50, y:0.10},
    lShoulder: {x:0.35, y:0.15},
    rShoulder: {x:0.65, y:0.15},
    lElbow:    {x:0.18, y:0.08},
    rElbow:    {x:0.82, y:0.08},
    lWrist:    {x:0.10, y:0.02},
    rWrist:    {x:0.90, y:0.02},
    lHip:      {x:0.40, y:0.48},
    rHip:      {x:0.60, y:0.48},
    lKnee:     {x:0.36, y:0.68},
    rKnee:     {x:0.64, y:0.68},
    lAnkle:    {x:0.34, y:0.86},
    rAnkle:    {x:0.66, y:0.86},
  },

  situp_up: {
    head:      {x:0.50, y:0.14},
    neck:      {x:0.50, y:0.22},
    lShoulder: {x:0.35, y:0.30},
    rShoulder: {x:0.65, y:0.30},
    lElbow:    {x:0.24, y:0.22},
    rElbow:    {x:0.76, y:0.22},
    lWrist:    {x:0.30, y:0.16},
    rWrist:    {x:0.70, y:0.16},
    lHip:      {x:0.40, y:0.60},
    rHip:      {x:0.60, y:0.60},
    lKnee:     {x:0.30, y:0.76},
    rKnee:     {x:0.70, y:0.76},
    lAnkle:    {x:0.26, y:0.93},
    rAnkle:    {x:0.74, y:0.93},
  },

  situp_down: {
    head:      {x:0.50, y:0.82},
    neck:      {x:0.50, y:0.75},
    lShoulder: {x:0.35, y:0.70},
    rShoulder: {x:0.65, y:0.70},
    lElbow:    {x:0.22, y:0.70},
    rElbow:    {x:0.78, y:0.70},
    lWrist:    {x:0.28, y:0.64},
    rWrist:    {x:0.72, y:0.64},
    lHip:      {x:0.40, y:0.60},
    rHip:      {x:0.60, y:0.60},
    lKnee:     {x:0.30, y:0.76},
    rKnee:     {x:0.70, y:0.76},
    lAnkle:    {x:0.26, y:0.93},
    rAnkle:    {x:0.74, y:0.93},
  },
};

/* exercise key → animation keyframes + timing ─────────────────── */
const EXERCISE_ANIMS = {
  squat:            { frames: ["stand","squat_down"],           period: 2000 },
  pushup:           { frames: ["pushup_up","pushup_down"],      period: 1800 },
  lunge:            { frames: ["stand","lunge_down"],           period: 2000 },
  bicep_curl:       { frames: ["stand","curl_up"],              period: 1600 },
  shoulder_press:   { frames: ["stand","press_up"],             period: 1800 },
  jumping_jack:     { frames: ["stand","jack_open"],            period: 1000 },
  plank:            { frames: ["plank_pose","plank_pose"],      period: 3000 },
  glute_bridge:     { frames: ["stand","glute_bridge_up"],      period: 2000 },
  high_knees:       { frames: ["high_knee_l","high_knee_r"],    period: 700  },
  mountain_climber: { frames: ["plank_pose","mountain_climber_l"], period: 700 },
  wall_sit:         { frames: ["wall_sit","wall_sit"],          period: 3000 },
  calf_raise:       { frames: ["stand","calf_raise_up"],        period: 1400 },
  burpee:           { frames: ["stand","pushup_down","burpee_jump"], period: 2400 },
  sit_up:           { frames: ["situp_down","situp_up"],        period: 2000 },
  crunch:           { frames: ["situp_down","situp_up"],        period: 1600 },
};

/* ─────────────────────────────────────────────────────────────────
   LERP helpers
───────────────────────────────────────────────────────────────── */
function lerpPt(a, b, t) {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}
function lerpPose(a, b, t) {
  const out = {};
  for (const k of Object.keys(a)) out[k] = lerpPt(a[k], b[k], t);
  return out;
}
/** Evaluate multi-keyframe animation at normalised time t ∈ [0,1] */
function evalAnim(frames, t) {
  const n = frames.length - 1;
  const scaled = t * n;
  const i = Math.min(Math.floor(scaled), n - 1);
  const frac = scaled - i;
  return lerpPose(POSES[frames[i]], POSES[frames[i + 1]], frac);
}

/* ─────────────────────────────────────────────────────────────────
   HUMAN FIGURE RENDERER
   Draws a full human figure on a canvas given a pose.
   W, H = canvas pixel dimensions.
───────────────────────────────────────────────────────────────── */
function drawHuman(ctx, W, H, pose, colors = {}) {
  const C = { ...COLORS, ...colors };
  const px = (j) => ({ x: pose[j].x * W, y: pose[j].y * H });

  // helper: thick rounded limb between two joints
  function limb(j1, j2, col, colDark, radius) {
    const a = px(j1), b = px(j2);
    const dx = b.x - a.x, dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len, ny = dx / len;
    const r = radius;

    ctx.beginPath();
    ctx.moveTo(a.x + nx * r, a.y + ny * r);
    ctx.lineTo(b.x + nx * r, b.y + ny * r);
    ctx.arc(b.x, b.y, r, Math.atan2(ny, nx), Math.atan2(-ny, -nx));
    ctx.lineTo(a.x - nx * r, a.y - ny * r);
    ctx.arc(a.x, a.y, r, Math.atan2(-ny, -nx), Math.atan2(ny, nx));
    ctx.closePath();

    const grd = ctx.createLinearGradient(a.x - nx * r, a.y - ny * r, a.x + nx * r, a.y + ny * r);
    grd.addColorStop(0, colDark);
    grd.addColorStop(0.5, col);
    grd.addColorStop(1, colDark);
    ctx.fillStyle = grd;
    ctx.fill();
  }

  ctx.clearRect(0, 0, W, H);

  // ── BACK LIMBS (drawn first, behind torso) ──────────────────────
  // right leg (behind)
  limb("rHip", "rKnee", C.pants, C.pantsDark, W * 0.038);
  limb("rKnee", "rAnkle", C.pants, C.pantsDark, W * 0.032);
  // right arm (behind)
  limb("rShoulder", "rElbow", C.shirt, C.shirtDark, W * 0.028);
  limb("rElbow", "rWrist", C.skin, C.skinDark, W * 0.022);

  // ── TORSO ────────────────────────────────────────────────────────
  const ls = px("lShoulder"), rs = px("rShoulder");
  const lh = px("lHip"),      rh = px("rHip");
  const neck = px("neck");
  ctx.beginPath();
  ctx.moveTo(ls.x, ls.y);
  ctx.lineTo(rs.x, rs.y);
  ctx.lineTo(rh.x, rh.y);
  ctx.lineTo(lh.x, lh.y);
  ctx.closePath();
  const torsoGrd = ctx.createLinearGradient(ls.x, ls.y, rs.x, rs.y);
  torsoGrd.addColorStop(0, C.shirtDark);
  torsoGrd.addColorStop(0.5, C.shirt);
  torsoGrd.addColorStop(1, C.shirtDark);
  ctx.fillStyle = torsoGrd;
  ctx.fill();

  // chest line accent
  const midShoulder = { x: (ls.x + rs.x) / 2, y: (ls.y + rs.y) / 2 };
  const midHip      = { x: (lh.x + rh.x) / 2, y: (lh.y + rh.y) / 2 };
  ctx.beginPath();
  ctx.moveTo(midShoulder.x, midShoulder.y);
  ctx.lineTo(midHip.x, midHip.y);
  ctx.strokeStyle = C.shirtDark;
  ctx.lineWidth = W * 0.012;
  ctx.stroke();

  // ── FRONT LIMBS ──────────────────────────────────────────────────
  // left leg
  limb("lHip", "lKnee", C.pants, C.pantsDark, W * 0.042);
  limb("lKnee", "lAnkle", C.pants, C.pantsDark, W * 0.035);
  // left arm
  limb("lShoulder", "lElbow", C.shirt, C.shirtDark, W * 0.030);
  limb("lElbow", "lWrist", C.skin, C.skinDark, W * 0.024);

  // ── FEET ─────────────────────────────────────────────────────────
  for (const side of ["l", "r"]) {
    const ankle = px(`${side}Ankle`);
    const knee  = px(`${side}Knee`);
    const dir   = side === "l" ? 1 : -1;
    ctx.beginPath();
    ctx.ellipse(ankle.x + dir * W * 0.03, ankle.y + H * 0.01, W * 0.055, H * 0.018, 0, 0, Math.PI * 2);
    ctx.fillStyle = C.shoes;
    ctx.fill();
  }

  // ── HANDS ────────────────────────────────────────────────────────
  for (const side of ["l", "r"]) {
    const wrist = px(`${side}Wrist`);
    ctx.beginPath();
    ctx.arc(wrist.x, wrist.y, W * 0.028, 0, Math.PI * 2);
    ctx.fillStyle = C.skin;
    ctx.fill();
  }

  // ── NECK ─────────────────────────────────────────────────────────
  const headPt = px("head");
  ctx.beginPath();
  ctx.moveTo(neck.x - W * 0.025, neck.y);
  ctx.lineTo(neck.x + W * 0.025, neck.y);
  ctx.lineTo(headPt.x + W * 0.022, headPt.y + H * 0.04);
  ctx.lineTo(headPt.x - W * 0.022, headPt.y + H * 0.04);
  ctx.closePath();
  const neckGrd = ctx.createLinearGradient(neck.x - W * 0.025, 0, neck.x + W * 0.025, 0);
  neckGrd.addColorStop(0, C.skinDark);
  neckGrd.addColorStop(0.5, C.skin);
  neckGrd.addColorStop(1, C.skinDark);
  ctx.fillStyle = neckGrd;
  ctx.fill();

  // ── HEAD ─────────────────────────────────────────────────────────
  const headR = W * 0.10;
  // skull
  ctx.beginPath();
  ctx.arc(headPt.x, headPt.y, headR, 0, Math.PI * 2);
  const headGrd = ctx.createRadialGradient(
    headPt.x - headR * 0.25, headPt.y - headR * 0.25, headR * 0.05,
    headPt.x, headPt.y, headR
  );
  headGrd.addColorStop(0, C.skin);
  headGrd.addColorStop(1, C.skinDark);
  ctx.fillStyle = headGrd;
  ctx.fill();

  // hair
  ctx.beginPath();
  ctx.arc(headPt.x, headPt.y, headR, Math.PI, 0);
  ctx.fillStyle = C.hair;
  ctx.fill();

  // eyes
  const eyeY = headPt.y - headR * 0.12;
  const eyeOff = headR * 0.32;
  for (const ex of [headPt.x - eyeOff, headPt.x + eyeOff]) {
    // white
    ctx.beginPath();
    ctx.ellipse(ex, eyeY, headR * 0.16, headR * 0.12, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#fff";
    ctx.fill();
    // iris
    ctx.beginPath();
    ctx.arc(ex, eyeY, headR * 0.08, 0, Math.PI * 2);
    ctx.fillStyle = "#2a4a8a";
    ctx.fill();
    // pupil
    ctx.beginPath();
    ctx.arc(ex, eyeY, headR * 0.04, 0, Math.PI * 2);
    ctx.fillStyle = "#000";
    ctx.fill();
  }

  // smile
  ctx.beginPath();
  ctx.arc(headPt.x, headPt.y + headR * 0.10, headR * 0.28, 0.15, Math.PI - 0.15);
  ctx.strokeStyle = C.skinDark;
  ctx.lineWidth = W * 0.012;
  ctx.stroke();

  // eyebrows (raise slightly — neutral/happy expression)
  for (const [ex, dir] of [[headPt.x - eyeOff, 1], [headPt.x + eyeOff, -1]]) {
    ctx.beginPath();
    ctx.arc(ex, eyeY - headR * 0.26, headR * 0.22, Math.PI + 0.3, Math.PI * 2 - 0.3);
    ctx.strokeStyle = C.hair;
    ctx.lineWidth = W * 0.014;
    ctx.stroke();
  }

  // ── SHOULDER CIRCLES (joint caps) ────────────────────────────────
  for (const j of ["lShoulder", "rShoulder"]) {
    const pt = px(j);
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, W * 0.038, 0, Math.PI * 2);
    ctx.fillStyle = C.shirt;
    ctx.fill();
    ctx.strokeStyle = C.shirtDark;
    ctx.lineWidth = W * 0.01;
    ctx.stroke();
  }
}

/* ─────────────────────────────────────────────────────────────────
   TRAINER CLASS
───────────────────────────────────────────────────────────────── */
class Trainer {
  constructor({ speechEl, stageEl, voiceToggleEl } = {}) {
    this.speechEl      = speechEl      || document.getElementById("trainer-speech");
    this.stageEl       = stageEl       || document.getElementById("trainer-stage");
    this.voiceToggleEl = voiceToggleEl || document.getElementById("voice-toggle");

    // canvases
    this.liveCanvas  = document.getElementById("trainer-canvas");
    this.demoCanvas  = document.getElementById("demo-canvas");

    this._exercise    = null;
    this._state       = "idle";
    this._voiceEnabled = (typeof Auth !== "undefined" ? Auth.getUser()?.voiceEnabled !== false : true);
    this._lastSpoken  = "";
    this._lastSpeakTime = 0;
    this._speakCooldown = 4000;
    this._raf         = null;
    this._startTs     = null;
    this._colorOverride = null;

    this._bindVoiceToggle();
    this._startLoop();
  }

  /* ── Canvas loop ────────────────────────────────────────────── */
  _startLoop() {
    const tick = (ts) => {
      this._raf = requestAnimationFrame(tick);
      if (!this._startTs) this._startTs = ts;
      const elapsed = ts - this._startTs;

      const anim = EXERCISE_ANIMS[this._exercise] || EXERCISE_ANIMS["squat"];
      const period = anim.period;

      let pose;
      if (this._state === "idle" || this._state === "paused") {
        pose = POSES.stand;
      } else if (this._state === "complete" || this._state === "celebrate") {
        // bounce up/down
        const bounce = (Math.sin((elapsed / 400) * Math.PI * 2) + 1) / 2;
        pose = lerpPose(POSES.stand, POSES[anim.frames[0]], bounce * 0.15);
      } else {
        // normal exercise animation — smooth ping-pong
        const t = (elapsed % period) / period;
        const pingpong = t < 0.5 ? t * 2 : (1 - t) * 2;
        const eased = pingpong < 0.5
          ? 2 * pingpong * pingpong
          : 1 - Math.pow(-2 * pingpong + 2, 2) / 2; // ease-in-out
        pose = evalAnim(anim.frames, eased);
      }

      const colors = this._colorOverride ? { shirt: this._colorOverride, shirtDark: this._colorOverride } : {};

      // draw on live canvas
      if (this.liveCanvas) {
        const ctx = this.liveCanvas.getContext("2d");
        const W = this.liveCanvas.width, H = this.liveCanvas.height;
        drawHuman(ctx, W, H, pose, colors);
      }
      // draw on demo canvas (same pose, different size)
      if (this.demoCanvas) {
        const ctx = this.demoCanvas.getContext("2d");
        const W = this.demoCanvas.width, H = this.demoCanvas.height;
        drawHuman(ctx, W, H, pose, colors);
      }
    };
    this._raf = requestAnimationFrame(tick);
  }

  /* ── Public API ─────────────────────────────────────────────── */
  setExercise(key) {
    this._exercise = key;
    this._startTs  = null; // reset animation phase
    if (this.stageEl) this.stageEl.setAttribute("data-exercise", key);
  }

  setState(state) {
    this._state = state;
    if (this.stageEl) this.stageEl.setAttribute("data-state", state);
    this._startTs = null;

    // color feedback
    if (state === "warn")      this._colorOverride = COLORS.warn;
    else if (state === "celebrate" || state === "complete") this._colorOverride = COLORS.celebrate;
    else                        this._colorOverride = null;

    // auto-clear warn after 2s
    if (state === "warn") {
      clearTimeout(this._warnTimer);
      this._warnTimer = setTimeout(() => {
        if (this._state === "warn") { this._state = "active"; this._colorOverride = null; }
      }, 2000);
    }
  }

  async demonstrate(exercise) {
    this.setExercise(exercise.key);
    this.setState("demo");
    this.say(`Watch me carefully. Here's how to do ${exercise.name}.`);
    await sleep(2400);
    for (const step of (exercise.instructions || [])) {
      this.say(step);
      await sleep(2200);
    }
    this.setState("idle");
    this.say("Now it's your turn. Get into position and let's begin.");
  }

  async countdown() {
    this.say("Starting in 3…"); await sleep(950);
    this.say("2…");            await sleep(950);
    this.say("1…");            await sleep(950);
    this.setState("active");
    this.say("Go!");
  }

  say(text) {
    if (!text) return;
    if (this.speechEl) {
      this.speechEl.textContent = text;
      this.speechEl.style.opacity = "0";
      requestAnimationFrame(() => {
        this.speechEl.style.transition = "opacity 0.25s";
        this.speechEl.style.opacity = "1";
      });
    }
    const now = Date.now();
    if (
      this._voiceEnabled &&
      !(text === this._lastSpoken && (now - this._lastSpeakTime) < this._speakCooldown)
    ) {
      this._speak(text);
      this._lastSpoken    = text;
      this._lastSpeakTime = now;
    }
  }

  _speak(text) {
    if (!window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const utt = new SpeechSynthesisUtterance(text);
    utt.rate   = 1.05;
    utt.pitch  = 1.0;
    utt.volume = 1.0;
    window.speechSynthesis.speak(utt);
  }

  toggleVoice() {
    this._voiceEnabled = !this._voiceEnabled;
    if (!this._voiceEnabled) window.speechSynthesis?.cancel();
    return this._voiceEnabled;
  }

  setVoiceEnabled(val) { this._voiceEnabled = !!val; }

  _bindVoiceToggle() {
    if (!this.voiceToggleEl) return;
    this.voiceToggleEl.addEventListener("click", () => {
      const on = this.toggleVoice();
      this.voiceToggleEl.textContent = on ? "🔊 Voice" : "🔇 Voice";
      this.voiceToggleEl.style.opacity = on ? "1" : "0.5";
    });
  }
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }
