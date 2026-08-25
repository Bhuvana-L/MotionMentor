/**
 * trainer.js  –  Self-hosted animated SVG exercise trainer
 *
 * No external dependencies. No CDN. Never blocked.
 * Each exercise renders as a clean CSS-animated SVG figure
 * showing the correct movement pattern.
 *
 * Same public API as before:
 *   new Trainer({ speechEl, stageEl, voiceToggleEl })
 *   trainer.setExercise(key)
 *   trainer.setState(state)
 *   trainer.demonstrate(exercise)
 *   trainer.countdown()
 *   trainer.say(text)
 *   trainer.toggleVoice()
 *   trainer.onResize()
 */

/* ─── Colour tokens ────────────────────────────────────────────── */
const T = {
  skin:     "#F2C49B",
  skinD:    "#D4956A",
  outfit:   "#42CCCC",
  outfitD:  "#1A9090",
  hair:     "#28160E",
  shoe:     "#EEEEEE",
  shoeS:    "#AAAAAA",
  shoeT:    "#42CCCC",
  eye:      "#2244AA",
  lip:      "#CC7766",
};

/* ─── SVG primitives ────────────────────────────────────────────
   All figures drawn in a 200×320 viewBox.
   Origin: feet at y≈295, head top at y≈20.
─────────────────────────────────────────────────────────────── */
function svgHead(cx, cy, r = 22) {
  return `
    <!-- Head -->
    <circle cx="${cx}" cy="${cy}" r="${r}" fill="${T.skin}"/>
    <!-- Hair cap -->
    <ellipse cx="${cx}" cy="${cy-6}" rx="${r+1}" ry="${r*0.7}" fill="${T.hair}"/>
    <!-- Ponytail -->
    <ellipse cx="${cx+r-2}" cy="${cy-10}" rx="8" ry="5" fill="${T.hair}" transform="rotate(-30,${cx+r-2},${cy-10})"/>
    <circle cx="${cx+r+8}" cy="${cy-2}" r="6" fill="${T.hair}"/>
    <!-- Face -->
    <circle cx="${cx-8}" cy="${cy+3}" r="3.5" fill="${T.eye}"/>
    <circle cx="${cx+8}" cy="${cy+3}" r="3.5" fill="${T.eye}"/>
    <circle cx="${cx-8}" cy="${cy+3}" r="1.5" fill="#050505"/>
    <circle cx="${cx+8}" cy="${cy+3}" r="1.5" fill="#050505"/>
    <path d="M${cx-6},${cy+10} Q${cx},${cy+15} ${cx+6},${cy+10}" stroke="${T.lip}" stroke-width="1.8" fill="none" stroke-linecap="round"/>
  `;
}

function svgTorso(x1,y1, x2,y2, x3,y3, x4,y4) {
  return `<polygon points="${x1},${y1} ${x2},${y2} ${x3},${y3} ${x4},${y4}" fill="${T.outfit}"/>`;
}

function svgLimb(x1,y1, x2,y2, w, col) {
  const dx = x2-x1, dy = y2-y1;
  const len = Math.hypot(dx,dy)||1;
  const nx = -dy/len*w, ny = dx/len*w;
  return `<polygon points="${x1+nx},${y1+ny} ${x2+nx},${y2+ny} ${x2-nx},${y2-ny} ${x1-nx},${y1-ny}" fill="${col}" rx="4"/>`;
}

function svgJoint(cx,cy,r,col) {
  return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${col}"/>`;
}

function svgShoe(cx,cy,side=1) {
  // sole
  return `
    <ellipse cx="${cx+side*8}" cy="${cy+8}" rx="18" ry="7" fill="${T.shoeS}"/>
    <ellipse cx="${cx+side*7}" cy="${cy+5}" rx="16" ry="6" fill="${T.shoe}"/>
    <ellipse cx="${cx+side*7}" cy="${cy+5}" rx="12" ry="3" fill="${T.shoeT}" opacity="0.7"/>
  `;
}

/* ══════════════════════════════════════════════════════════════
   EXERCISE SVG GENERATORS
   Each returns a full <svg>…</svg> string with CSS animation.
══════════════════════════════════════════════════════════════ */

function buildSVG(animCSS, bodyFn) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 320" width="100%" height="100%">
  <defs>
    <style>
      ${animCSS}
    </style>
    <!-- soft shadow -->
    <radialGradient id="shad" cx="50%" cy="100%" r="30%">
      <stop offset="0%" stop-color="#000" stop-opacity="0.25"/>
      <stop offset="100%" stop-color="#000" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <ellipse cx="100" cy="308" rx="48" ry="10" fill="url(#shad)"/>
  ${bodyFn()}
</svg>`;
}

/* ─── SQUAT ────────────────────────────────────────────────────── */
function gifSquat() {
  return buildSVG(`
    @keyframes squat {
      0%,100%{transform:translateY(0)}
      50%{transform:translateY(38px)}
    }
    @keyframes squat-leg {
      0%,100%{transform:rotate(0deg)}
      50%{transform:rotate(42deg)}
    }
    .sq-body { animation: squat 2s ease-in-out infinite; transform-origin:100px 160px; }
  `, () => `
  <g class="sq-body">
    ${svgHead(100, 42)}
    <!-- Neck -->
    <rect x="96" y="63" width="8" height="14" rx="4" fill="${T.skin}"/>
    <!-- Torso -->
    <rect x="72" y="77" width="56" height="62" rx="12" fill="${T.outfit}"/>
    <!-- Waistband -->
    <rect x="70" y="128" width="60" height="10" rx="4" fill="${T.outfitD}"/>
    <!-- Arms -->
    <rect x="44" y="80" width="28" height="14" rx="7" fill="${T.outfit}" transform="rotate(18,58,87)"/>
    <rect x="32" y="106" width="26" height="12" rx="6" fill="${T.skin}" transform="rotate(-8,45,112)"/>
    <rect x="128" y="80" width="28" height="14" rx="7" fill="${T.outfit}" transform="rotate(-18,142,87)"/>
    <rect x="142" y="106" width="26" height="12" rx="6" fill="${T.skin}" transform="rotate(8,155,112)"/>
    <!-- Hips/Thighs (rotate on squat) -->
    <rect x="72" y="138" width="22" height="52" rx="9" fill="${T.outfit}" transform-origin="83 138">
      <animateTransform attributeName="transform" type="rotate" values="0,83,138;40,83,138;0,83,138" dur="2s" repeatCount="indefinite" calcMode="spline" keySplines="0.4 0 0.6 1;0.4 0 0.6 1"/>
    </rect>
    <rect x="106" y="138" width="22" height="52" rx="9" fill="${T.outfit}" transform-origin="117 138">
      <animateTransform attributeName="transform" type="rotate" values="0,117,138;-40,117,138;0,117,138" dur="2s" repeatCount="indefinite" calcMode="spline" keySplines="0.4 0 0.6 1;0.4 0 0.6 1"/>
    </rect>
    <!-- Shins -->
    <rect x="74" y="188" width="18" height="46" rx="8" fill="${T.outfit}" transform-origin="83 188">
      <animateTransform attributeName="transform" type="rotate" values="0,83,188;-40,83,188;0,83,188" dur="2s" repeatCount="indefinite" calcMode="spline" keySplines="0.4 0 0.6 1;0.4 0 0.6 1"/>
    </rect>
    <rect x="108" y="188" width="18" height="46" rx="8" fill="${T.outfit}" transform-origin="117 188">
      <animateTransform attributeName="transform" type="rotate" values="0,117,188;40,117,188;0,117,188" dur="2s" repeatCount="indefinite" calcMode="spline" keySplines="0.4 0 0.6 1;0.4 0 0.6 1"/>
    </rect>
    <!-- Shoes -->
    ${svgShoe(78, 286, -1)}
    ${svgShoe(118, 286, 1)}
  </g>`);
}

/* ─── PUSH-UP ───────────────────────────────────────────────────── */
function gifPushup() {
  return buildSVG(`
    @keyframes pu {
      0%,100%{transform:translateY(0)}
      50%{transform:translateY(16px)}
    }
    .pu-body { animation: pu 1.8s ease-in-out infinite; transform-origin:100px 200px; }
  `, () => `
  <g transform="rotate(-15,100,200)">
    <g class="pu-body">
      ${svgHead(46, 162)}
      <rect x="52" y="172" width="90" height="22" rx="10" fill="${T.outfit}"/>
      <!-- left arm up -->
      <rect x="30" y="168" width="24" height="12" rx="6" fill="${T.outfit}" transform="rotate(55,42,174)"/>
      <rect x="22" y="204" width="22" height="10" rx="5" fill="${T.skin}" transform="rotate(-10,33,209)"/>
      <!-- right arm up -->
      <rect x="128" y="168" width="24" height="12" rx="6" fill="${T.outfit}" transform="rotate(-55,140,174)"/>
      <rect x="140" y="204" width="22" height="10" rx="5" fill="${T.skin}" transform="rotate(10,151,209)"/>
      <!-- legs -->
      <rect x="80" y="192" width="80" height="18" rx="8" fill="${T.outfit}"/>
      ${svgShoe(155, 202, 1)}
    </g>
  </g>`);
}

/* ─── LUNGE ────────────────────────────────────────────────────── */
function gifLunge() {
  return buildSVG(`
    @keyframes lunge {
      0%,100%{transform:translateY(0)}
      50%{transform:translateY(22px)}
    }
    .lu-body { animation: lunge 2s ease-in-out infinite; transform-origin:100px 160px; }
  `, () => `
  <g class="lu-body">
    ${svgHead(100, 42)}
    <rect x="96" y="63" width="8" height="14" rx="4" fill="${T.skin}"/>
    <rect x="74" y="77" width="52" height="60" rx="12" fill="${T.outfit}"/>
    <!-- Arms natural hang -->
    <rect x="52" y="80" width="14" height="40" rx="7" fill="${T.outfit}"/>
    <rect x="54" y="118" width="12" height="30" rx="6" fill="${T.skin}"/>
    <rect x="134" y="80" width="14" height="40" rx="7" fill="${T.outfit}"/>
    <rect x="136" y="118" width="12" height="30" rx="6" fill="${T.skin}"/>
    <!-- Front leg (left) bent -->
    <rect x="76" y="137" width="20" height="50" rx="9" fill="${T.outfit}" transform="rotate(-18,86,137)"/>
    <rect x="68" y="180" width="18" height="46" rx="8" fill="${T.outfit}" transform="rotate(22,77,180)"/>
    ${svgShoe(62, 278, -1)}
    <!-- Back leg (right) extended -->
    <rect x="104" y="137" width="20" height="50" rx="9" fill="${T.outfit}" transform="rotate(22,114,137)"/>
    <rect x="116" y="182" width="18" height="44" rx="8" fill="${T.outfit}" transform="rotate(-8,125,182)"/>
    ${svgShoe(128, 282, 1)}
  </g>`);
}

/* ─── JUMPING JACKS ─────────────────────────────────────────────── */
function gifJumpingJack() {
  return buildSVG(`
    @keyframes jj-arm-l {
      0%,100%{transform:rotate(0deg)}
      50%{transform:rotate(-125deg)}
    }
    @keyframes jj-arm-r {
      0%,100%{transform:rotate(0deg)}
      50%{transform:rotate(125deg)}
    }
    @keyframes jj-leg-l {
      0%,100%{transform:rotate(0deg)}
      50%{transform:rotate(-30deg)}
    }
    @keyframes jj-leg-r {
      0%,100%{transform:rotate(0deg)}
      50%{transform:rotate(30deg)}
    }
    .jj-arm-l { animation: jj-arm-l 0.9s ease-in-out infinite; transform-origin:84px 92px; }
    .jj-arm-r { animation: jj-arm-r 0.9s ease-in-out infinite; transform-origin:116px 92px; }
    .jj-leg-l { animation: jj-leg-l 0.9s ease-in-out infinite; transform-origin:88px 148px; }
    .jj-leg-r { animation: jj-leg-r 0.9s ease-in-out infinite; transform-origin:112px 148px; }
  `, () => `
    ${svgHead(100, 42)}
    <rect x="96" y="63" width="8" height="14" rx="4" fill="${T.skin}"/>
    <rect x="76" y="77" width="48" height="62" rx="12" fill="${T.outfit}"/>
    <!-- Arms -->
    <g class="jj-arm-l">
      <rect x="54" y="83" width="30" height="13" rx="6" fill="${T.outfit}"/>
      <rect x="36" y="96" width="26" height="12" rx="6" fill="${T.skin}"/>
    </g>
    <g class="jj-arm-r">
      <rect x="116" y="83" width="30" height="13" rx="6" fill="${T.outfit}"/>
      <rect x="138" y="96" width="26" height="12" rx="6" fill="${T.skin}"/>
    </g>
    <!-- Legs -->
    <g class="jj-leg-l">
      <rect x="76" y="139" width="20" height="50" rx="9" fill="${T.outfit}"/>
      <rect x="78" y="185" width="18" height="46" rx="8" fill="${T.outfit}"/>
      ${svgShoe(74, 286, -1)}
    </g>
    <g class="jj-leg-r">
      <rect x="104" y="139" width="20" height="50" rx="9" fill="${T.outfit}"/>
      <rect x="106" y="185" width="18" height="46" rx="8" fill="${T.outfit}"/>
      ${svgShoe(112, 286, 1)}
    </g>
  `);
}

/* ─── PLANK ─────────────────────────────────────────────────────── */
function gifPlank() {
  return buildSVG(`
    @keyframes pl-breath {
      0%,100%{transform:translateY(0)}
      50%{transform:translateY(3px)}
    }
    .pl-body { animation: pl-breath 3s ease-in-out infinite; }
  `, () => `
  <g transform="translate(10,80) rotate(-8,100,160)">
    <g class="pl-body">
      ${svgHead(36, 148)}
      <!-- Body horizontal -->
      <rect x="46" y="152" width="116" height="20" rx="10" fill="${T.outfit}"/>
      <!-- Shoulders/arms down -->
      <rect x="40" y="160" width="14" height="38" rx="7" fill="${T.outfit}" transform="rotate(10,47,168)"/>
      <rect x="36" y="192" width="12" height="14" rx="6" fill="${T.skin}"/>
      <rect x="126" y="160" width="14" height="38" rx="7" fill="${T.outfit}" transform="rotate(-10,133,168)"/>
      <rect x="130" y="192" width="12" height="14" rx="6" fill="${T.skin}"/>
      <!-- Legs flat -->
      <rect x="162" y="152" width="28" height="18" rx="8" fill="${T.outfit}"/>
      ${svgShoe(174, 165, 1)}
    </g>
  </g>`);
}

/* ─── HIGH KNEES ─────────────────────────────────────────────────── */
function gifHighKnees() {
  return buildSVG(`
    @keyframes hk-kl {
      0%,100%{transform:rotate(0deg)}
      25%{transform:rotate(-70deg)}
      75%{transform:rotate(0deg)}
    }
    @keyframes hk-kr {
      0%,50%{transform:rotate(0deg)}
      75%{transform:rotate(-70deg)}
    }
    @keyframes hk-al {
      0%,100%{transform:rotate(0deg)}
      25%{transform:rotate(40deg)}
      75%{transform:rotate(0deg)}
    }
    @keyframes hk-ar {
      0%,50%{transform:rotate(0deg)}
      75%{transform:rotate(40deg)}
    }
    .hk-kl { animation: hk-kl 0.7s ease-in-out infinite; transform-origin:88px 148px; }
    .hk-kr { animation: hk-kr 0.7s ease-in-out infinite; transform-origin:112px 148px; }
    .hk-al { animation: hk-al 0.7s ease-in-out infinite; transform-origin:80px 92px; }
    .hk-ar { animation: hk-ar 0.7s ease-in-out infinite; transform-origin:120px 92px; }
  `, () => `
    ${svgHead(100, 42)}
    <rect x="96" y="63" width="8" height="14" rx="4" fill="${T.skin}"/>
    <rect x="76" y="77" width="48" height="62" rx="12" fill="${T.outfit}"/>
    <g class="hk-al">
      <rect x="56" y="84" width="14" height="38" rx="7" fill="${T.outfit}"/>
      <rect x="56" y="118" width="12" height="28" rx="6" fill="${T.skin}"/>
    </g>
    <g class="hk-ar">
      <rect x="130" y="84" width="14" height="38" rx="7" fill="${T.outfit}"/>
      <rect x="130" y="118" width="12" height="28" rx="6" fill="${T.skin}"/>
    </g>
    <g class="hk-kl">
      <rect x="76" y="139" width="20" height="50" rx="9" fill="${T.outfit}"/>
      <rect x="78" y="185" width="18" height="42" rx="8" fill="${T.outfit}"/>
      ${svgShoe(74, 278, -1)}
    </g>
    <g class="hk-kr">
      <rect x="104" y="139" width="20" height="50" rx="9" fill="${T.outfit}"/>
      <rect x="106" y="185" width="18" height="42" rx="8" fill="${T.outfit}"/>
      ${svgShoe(112, 278, 1)}
    </g>
  `);
}

/* ─── GLUTE BRIDGE ─────────────────────────────────────────────── */
function gifGluteBridge() {
  return buildSVG(`
    @keyframes gb {
      0%,100%{transform:translateY(0)}
      50%{transform:translateY(-32px)}
    }
    .gb-hips { animation: gb 2s ease-in-out infinite; transform-origin:100px 200px; }
  `, () => `
  <g transform="translate(0,20)">
    <!-- Ground -->
    <rect x="20" y="290" width="160" height="6" rx="3" fill="#1e1e1e"/>
    <!-- Head (lying down) -->
    <circle cx="38" cy="260" r="22" fill="${T.skin}"/>
    <ellipse cx="38" cy="254" rx="23" ry="16" fill="${T.hair}"/>
    <!-- Upper body flat -->
    <rect x="46" y="250" width="60" height="22" rx="10" fill="${T.outfit}"/>
    <!-- Arms flat -->
    <rect x="44" y="258" width="14" height="40" rx="7" fill="${T.outfit}" transform="rotate(-80,51,265)"/>
    <rect x="104" y="258" width="14" height="40" rx="7" fill="${T.outfit}" transform="rotate(80,111,265)"/>
    <!-- Hips / thighs (animated up) -->
    <g class="gb-hips">
      <rect x="78" y="225" width="44" height="22" rx="10" fill="${T.outfit}"/>
      <rect x="72" y="242" width="22" height="44" rx="9" fill="${T.outfit}" transform="rotate(-38,83,242)"/>
      <rect x="106" y="242" width="22" height="44" rx="9" fill="${T.outfit}" transform="rotate(38,117,242)"/>
    </g>
    <!-- Shins/feet flat on ground -->
    <rect x="62" y="272" width="18" height="38" rx="8" fill="${T.outfit}"/>
    <rect x="120" y="272" width="18" height="38" rx="8" fill="${T.outfit}"/>
    ${svgShoe(62, 300, -1)}
    ${svgShoe(122, 300, 1)}
  </g>`);
}

/* ─── MOUNTAIN CLIMBER ─────────────────────────────────────────── */
function gifMountainClimber() {
  return buildSVG(`
    @keyframes mc-l {
      0%,100%{transform:rotate(0deg)}
      50%{transform:rotate(-55deg)}
    }
    @keyframes mc-r {
      0%,50%{transform:rotate(-55deg)}
      100%{transform:rotate(0deg)}
    }
    .mc-ll { animation: mc-l 0.7s ease-in-out infinite; transform-origin:88px 195px; }
    .mc-rl { animation: mc-r 0.7s ease-in-out infinite; transform-origin:112px 195px; }
  `, () => `
  <g transform="rotate(-12,100,190)">
    ${svgHead(42, 162)}
    <rect x="52" y="168" width="100" height="20" rx="10" fill="${T.outfit}"/>
    <rect x="36" y="170" width="14" height="36" rx="7" fill="${T.outfit}" transform="rotate(14,43,178)"/>
    <rect x="30" y="200" width="12" height="14" rx="6" fill="${T.skin}"/>
    <rect x="132" y="170" width="14" height="36" rx="7" fill="${T.outfit}" transform="rotate(-14,139,178)"/>
    <rect x="136" y="200" width="12" height="14" rx="6" fill="${T.skin}"/>
    <g class="mc-ll">
      <rect x="76" y="186" width="20" height="48" rx="9" fill="${T.outfit}"/>
      <rect x="78" y="228" width="18" height="40" rx="8" fill="${T.outfit}"/>
    </g>
    <g class="mc-rl">
      <rect x="104" y="186" width="20" height="48" rx="9" fill="${T.outfit}"/>
      <rect x="106" y="228" width="18" height="40" rx="8" fill="${T.outfit}"/>
    </g>
  </g>`);
}

/* ─── WALL SIT ──────────────────────────────────────────────────── */
function gifWallSit() {
  return buildSVG(`
    @keyframes ws-breath {
      0%,100%{transform:scaleY(1)}
      50%{transform:scaleY(1.02)}
    }
    .ws-body { animation: ws-breath 3s ease-in-out infinite; transform-origin:100px 150px; }
  `, () => `
  <!-- Wall -->
  <rect x="148" y="40" width="12" height="260" rx="4" fill="#1A9090" opacity="0.4"/>
  <g class="ws-body">
    ${svgHead(100, 50)}
    <rect x="96" y="71" width="8" height="14" rx="4" fill="${T.skin}"/>
    <!-- Torso upright against wall -->
    <rect x="76" y="85" width="52" height="72" rx="12" fill="${T.outfit}"/>
    <!-- Arms at sides -->
    <rect x="56" y="88" width="14" height="48" rx="7" fill="${T.outfit}"/>
    <rect x="58" y="132" width="12" height="32" rx="6" fill="${T.skin}"/>
    <rect x="130" y="88" width="14" height="48" rx="7" fill="${T.outfit}"/>
    <rect x="132" y="132" width="12" height="32" rx="6" fill="${T.skin}"/>
    <!-- Thighs horizontal (90°) -->
    <rect x="62" y="157" width="76" height="20" rx="8" fill="${T.outfit}" transform="rotate(0,100,167)"/>
    <!-- Shins vertical down -->
    <rect x="70" y="175" width="18" height="68" rx="8" fill="${T.outfit}"/>
    <rect x="112" y="175" width="18" height="68" rx="8" fill="${T.outfit}"/>
    ${svgShoe(72, 296, -1)}
    ${svgShoe(118, 296, 1)}
  </g>`);
}

/* ─── CALF RAISE ────────────────────────────────────────────────── */
function gifCalfRaise() {
  return buildSVG(`
    @keyframes cr {
      0%,100%{transform:translateY(0)}
      50%{transform:translateY(-22px)}
    }
    .cr-body { animation: cr 1.4s ease-in-out infinite; transform-origin:100px 200px; }
  `, () => `
  <g class="cr-body">
    ${svgHead(100, 42)}
    <rect x="96" y="63" width="8" height="14" rx="4" fill="${T.skin}"/>
    <rect x="76" y="77" width="48" height="62" rx="12" fill="${T.outfit}"/>
    <rect x="58" y="80" width="14" height="42" rx="7" fill="${T.outfit}"/>
    <rect x="60" y="118" width="12" height="30" rx="6" fill="${T.skin}"/>
    <rect x="128" y="80" width="14" height="42" rx="7" fill="${T.outfit}"/>
    <rect x="130" y="118" width="12" height="30" rx="6" fill="${T.skin}"/>
    <rect x="78" y="139" width="20" height="52" rx="9" fill="${T.outfit}"/>
    <rect x="102" y="139" width="20" height="52" rx="9" fill="${T.outfit}"/>
    <rect x="80" y="188" width="18" height="50" rx="8" fill="${T.outfit}"/>
    <rect x="102" y="188" width="18" height="50" rx="8" fill="${T.outfit}"/>
    ${svgShoe(78, 292, -1)}
    ${svgShoe(110, 292, 1)}
  </g>`);
}

/* ─── BURPEE ────────────────────────────────────────────────────── */
function gifBurpee() {
  return buildSVG(`
    @keyframes bu {
      0%,20%{transform:translateY(0) scale(1)}
      40%,60%{transform:translateY(80px) scale(0.85)}
      80%,100%{transform:translateY(-20px) scale(1.05)}
    }
    .bu-body { animation: bu 2.4s ease-in-out infinite; transform-origin:100px 180px; }
  `, () => `
  <g class="bu-body">
    ${svgHead(100, 42)}
    <rect x="96" y="63" width="8" height="14" rx="4" fill="${T.skin}"/>
    <rect x="76" y="77" width="48" height="60" rx="12" fill="${T.outfit}"/>
    <rect x="44" y="76" width="14" height="40" rx="7" fill="${T.outfit}" transform="rotate(-30,51,83)"/>
    <rect x="142" y="76" width="14" height="40" rx="7" fill="${T.outfit}" transform="rotate(30,149,83)"/>
    <rect x="78" y="137" width="20" height="52" rx="9" fill="${T.outfit}"/>
    <rect x="102" y="137" width="20" height="52" rx="9" fill="${T.outfit}"/>
    <rect x="80" y="185" width="18" height="46" rx="8" fill="${T.outfit}"/>
    <rect x="102" y="185" width="18" height="46" rx="8" fill="${T.outfit}"/>
    ${svgShoe(78, 284, -1)}
    ${svgShoe(110, 284, 1)}
  </g>`);
}

/* ─── GENERIC STANDING (for any unmapped exercise) ─────────────── */
function gifGeneric(name="") {
  return buildSVG(`
    @keyframes gen {
      0%,100%{transform:translateY(0)}
      50%{transform:translateY(-8px)}
    }
    .gen-body { animation: gen 2s ease-in-out infinite; transform-origin:100px 180px; }
    .gen-label { font:bold 13px sans-serif; fill:#42CCCC; text-anchor:middle; }
  `, () => `
  <g class="gen-body">
    ${svgHead(100, 42)}
    <rect x="96" y="63" width="8" height="14" rx="4" fill="${T.skin}"/>
    <rect x="76" y="77" width="48" height="62" rx="12" fill="${T.outfit}"/>
    <rect x="58" y="80" width="14" height="42" rx="7" fill="${T.outfit}"/>
    <rect x="60" y="118" width="12" height="30" rx="6" fill="${T.skin}"/>
    <rect x="128" y="80" width="14" height="42" rx="7" fill="${T.outfit}"/>
    <rect x="130" y="118" width="12" height="30" rx="6" fill="${T.skin}"/>
    <rect x="78" y="139" width="20" height="52" rx="9" fill="${T.outfit}"/>
    <rect x="102" y="139" width="20" height="52" rx="9" fill="${T.outfit}"/>
    <rect x="80" y="188" width="18" height="50" rx="8" fill="${T.outfit}"/>
    <rect x="102" y="188" width="18" height="50" rx="8" fill="${T.outfit}"/>
    ${svgShoe(78, 292, -1)}
    ${svgShoe(110, 292, 1)}
  </g>
  <text class="gen-label" x="100" y="316">${name}</text>`);
}

/* ─── Exercise → SVG builder map ───────────────────────────────── */
const EXERCISE_SVGS = {
  squat:             gifSquat,
  jump_squat:        gifSquat,
  pushup:            gifPushup,
  incline_pushup:    gifPushup,
  pike_pushup:       gifPushup,
  tricep_dip:        gifPushup,
  lunge:             gifLunge,
  step_up:           gifLunge,
  skater_jump:       gifLunge,
  skater_step:       gifLunge,
  jumping_jack:      gifJumpingJack,
  plank:             gifPlank,
  bird_dog:          gifPlank,
  mountain_climber:  gifMountainClimber,
  high_knees:        gifHighKnees,
  butt_kicks:        gifHighKnees,
  marching_in_place: gifHighKnees,
  glute_bridge:      gifGluteBridge,
  sit_up:            gifGluteBridge,
  crunch:            gifGluteBridge,
  wall_sit:          gifWallSit,
  calf_raise:        gifCalfRaise,
  burpee:            gifBurpee,
};

function getExerciseSVG(key, name) {
  const builder = EXERCISE_SVGS[key];
  return builder ? builder() : gifGeneric(name || key);
}

/* ═══════════════════════════════════════════════════════════════
   TRAINER CLASS
═══════════════════════════════════════════════════════════════ */
class Trainer {
  constructor({ speechEl, stageEl, voiceToggleEl } = {}) {
    this.speechEl      = speechEl      || document.getElementById("trainer-speech");
    this.stageEl       = stageEl       || document.getElementById("trainer-stage");
    this.voiceToggleEl = voiceToggleEl || document.getElementById("voice-toggle");

    this._exercise     = null;
    this._exerciseName = "";
    this._state        = "idle";
    this._voiceEnabled = Auth?.getUser?.()?.voiceEnabled !== false;
    this._lastSpoken   = "";
    this._lastSpeakTs  = 0;
    this._cooldown     = 4000;

    // Build display containers — live stage only (demo GIF is handled by workout.js)
    this._liveWrap = this._ensureWrap("trainer-stage", "trainer-svg-wrap");
    this._demoWrap = null; // GIF injected directly by workout.js; do not touch demo-gif-wrap

    this._bindVoiceToggle();
  }

  _ensureWrap(parentId, wrapId) {
    const parent = document.getElementById(parentId);
    if (!parent) return null;
    // Only remove legacy canvas/spinner — never remove img (GIF injected by workout.js)
    parent.querySelector("canvas")?.remove();
    parent.querySelector(".gif-spinner")?.remove();

    let wrap = document.getElementById(wrapId);
    if (!wrap) {
      wrap = document.createElement("div");
      wrap.id = wrapId;
      wrap.style.cssText = "width:100%;height:100%;display:flex;align-items:center;justify-content:center;";
      parent.prepend(wrap);
    }
    return wrap;
  }

  _renderSVG() {
    // Nothing to render — both panels now use exercise GIFs injected by workout.js
    // Keep this as a no-op so setState/setExercise don't throw.
  }

  _applyStateStyle() {
    const filter = this._state === "warn"
      ? "sepia(1) saturate(4) hue-rotate(-25deg)"
      : this._state === "celebrate" || this._state === "complete"
        ? "hue-rotate(45deg) saturate(1.6) brightness(1.1)"
        : "";
    // Only tint the demo-card SVG, never the live GIF panel
    if (this._demoWrap) this._demoWrap.style.filter = filter;
  }

  /* ── Public API ───────────────────────────────────────────── */
  setExercise(key, name) {
    this._exercise     = key;
    this._exerciseName = name || key;
    this._renderSVG();
    this.stageEl?.setAttribute("data-exercise", key);
  }

  setState(state) {
    this._state = state;
    this.stageEl?.setAttribute("data-state", state);
    this._applyStateStyle();
    if (state === "warn") {
      setTimeout(() => {
        if (this._state === "warn") { this._state = "active"; this._applyStateStyle(); }
      }, 2200);
    }
  }

  async demonstrate(exercise) {
    this.setExercise(exercise.key, exercise.name);
    this.setState("demo");
    this.say(`Watch me carefully. Here's how to do ${exercise.name}.`);
    await _sleep(2200);
    for (const step of (exercise.instructions || []).slice(0, 3)) {
      this.say(step);
      await _sleep(2600);
    }
    this.setState("idle");
    this.say("Now it's your turn!");
  }

  async countdown() {
    this.say("Starting in 3."); await _sleep(950);
    this.say("2.");             await _sleep(950);
    this.say("1.");             await _sleep(950);
    this.setState("active");
    this.say("Go!");
  }

  say(text) {
    if (!text) return;
    if (this.speechEl) {
      this.speechEl.textContent  = text;
      this.speechEl.style.opacity = "0";
      requestAnimationFrame(() => {
        this.speechEl.style.transition = "opacity .22s";
        this.speechEl.style.opacity    = "1";
      });
    }
    const now = Date.now();
    const dup = text === this._lastSpoken && (now - this._lastSpeakTs) < this._cooldown;
    if (this._voiceEnabled && !dup) {
      this._speak(text);
      this._lastSpoken  = text;
      this._lastSpeakTs = now;
    }
  }

  _speak(text) {
    if (!window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.rate = 1.05; u.pitch = 1.05; u.volume = 1;
    window.speechSynthesis.speak(u);
  }

  toggleVoice() {
    this._voiceEnabled = !this._voiceEnabled;
    if (!this._voiceEnabled) window.speechSynthesis?.cancel();
    return this._voiceEnabled;
  }
  setVoiceEnabled(v) { this._voiceEnabled = !!v; }
  onResize() {}

  _bindVoiceToggle() {
    if (!this.voiceToggleEl) return;
    this.voiceToggleEl.addEventListener("click", () => {
      const on = this.toggleVoice();
      this.voiceToggleEl.textContent   = on ? "🔊 Voice" : "🔇 Voice";
      this.voiceToggleEl.style.opacity = on ? "1" : ".45";
    });
  }
}

function _sleep(ms) { return new Promise(r => setTimeout(r, ms)); }
