"""
rep_counter.py
Exercise-specific state machines for rep counting.

Rep-counting rule:
  A rep is counted when the person completes ≥ 80 % of the full movement range
  and returns toward the start position.  Reaching 80 % of depth counts the
  same as reaching full depth, so near-complete reps are not wasted.

correct_reps is incremented only if form_ok=True on the completing frame.
"""

from pose_detector import PoseDetector

# Fraction of full range that counts as a complete rep (0–1).
REP_THRESHOLD = 0.80


class RepCounter:
    def __init__(self, exercise: str, difficulty: str = "beginner"):
        self.exercise   = exercise
        self.difficulty = difficulty
        self.reps         = 0
        self.correct_reps = 0
        self.stage        = "start"

    def update(self, landmarks: dict, form_ok: bool) -> bool:
        """
        Update state machine with new landmarks.
        Returns True if a rep was just completed.
        """
        method = getattr(self, f"_update_{self.exercise}", None)
        if method is None:
            return False
        return method(landmarks, form_ok)

    # ── Angle helper ────────────────────────────────────────────────
    @staticmethod
    def _ang(a, b, c, lm):
        if not all(k in lm for k in [a, b, c]):
            return None
        return PoseDetector.calculate_angle(lm[a], lm[b], lm[c])

    # ── Generic angle-based rep counter ─────────────────────────────
    # start_angle : angle at the resting/start position (large angle = extended)
    # end_angle   : angle at full depth/contraction (small angle = bent)
    # Returns True if a rep was completed.
    def _angle_rep(self, angle, form_ok,
                   start_angle, end_angle,
                   stage_down="down", stage_up="up"):
        """
        Counts a rep when the person reaches 80% of the range from
        start_angle toward end_angle, then returns back past 80% toward
        start_angle.

        start_angle > end_angle  (e.g. squat: start≈170°, end≈90°)
        """
        if angle is None:
            return False

        full_range   = start_angle - end_angle            # e.g. 80°
        down_trigger = start_angle - full_range * REP_THRESHOLD  # 80 % depth
        up_trigger   = start_angle - full_range * (1 - REP_THRESHOLD)  # 80 % return

        if self.stage in (stage_up, "start") and angle <= down_trigger:
            self.stage = stage_down
        elif self.stage == stage_down and angle >= up_trigger:
            self.reps += 1
            if form_ok:
                self.correct_reps += 1
            self.stage = stage_up
            return True
        return False

    # ── Squat ────────────────────────────────────────────────────────
    # Full range: ~170° (standing) → ~90° (parallel squat)
    def _update_squat(self, lm, form_ok):
        angle = self._ang("left_hip", "left_knee", "left_ankle", lm)
        return self._angle_rep(angle, form_ok,
                               start_angle=170, end_angle=90)

    # ── Push-up ──────────────────────────────────────────────────────
    # Full range: ~160° (up) → ~70° (chest near floor)
    def _update_pushup(self, lm, form_ok):
        angle = self._ang("left_shoulder", "left_elbow", "left_wrist", lm)
        return self._angle_rep(angle, form_ok,
                               start_angle=160, end_angle=70)

    # ── Lunge ────────────────────────────────────────────────────────
    # Full range: ~170° (standing) → ~85° (lunge depth)
    def _update_lunge(self, lm, form_ok):
        angle = self._ang("left_hip", "left_knee", "left_ankle", lm)
        return self._angle_rep(angle, form_ok,
                               start_angle=170, end_angle=85)

    # ── Bicep Curl ───────────────────────────────────────────────────
    # Full range: ~160° (extended) → ~35° (fully curled)
    def _update_bicep_curl(self, lm, form_ok):
        angle = self._ang("left_shoulder", "left_elbow", "left_wrist", lm)
        return self._angle_rep(angle, form_ok,
                               start_angle=160, end_angle=35)

    # ── Shoulder Press ───────────────────────────────────────────────
    # Movement is reversed: start bent (~90°) → press overhead (~165°)
    # Swap start/end so "down_trigger" goes in the upward direction.
    def _update_shoulder_press(self, lm, form_ok):
        angle = self._ang("left_shoulder", "left_elbow", "left_wrist", lm)
        if angle is None:
            return False
        # Here "up" means arms extended, so we invert the logic:
        full_range   = 165 - 90                              # 75°
        up_trigger   = 90 + full_range * REP_THRESHOLD       # 80 % extended
        down_trigger = 90 + full_range * (1 - REP_THRESHOLD) # 80 % returned

        if self.stage in ("down", "start") and angle >= up_trigger:
            self.stage = "up"
        elif self.stage == "up" and angle <= down_trigger:
            self.reps += 1
            if form_ok:
                self.correct_reps += 1
            self.stage = "down"
            return True
        return False

    # ── Jumping Jack ─────────────────────────────────────────────────
    # Positional (arms/feet spread), not angle-based — keep as-is.
    def _update_jumping_jack(self, lm, form_ok):
        if "left_wrist" not in lm or "right_wrist" not in lm:
            return False
        l_wrist_y = lm["left_wrist"]["y"]
        l_sh_y    = lm.get("left_shoulder", {}).get("y", 0.5)
        feet_apart = False
        if "left_ankle" in lm and "right_ankle" in lm:
            # 80 % of typical full spread (~0.25) → 0.20
            feet_apart = abs(lm["left_ankle"]["x"] - lm["right_ankle"]["x"]) > 0.20 * REP_THRESHOLD

        # Arms 80 % overhead: reduce the required wrist-above-shoulder gap
        arms_up = l_wrist_y < (l_sh_y - 0.08 * REP_THRESHOLD)

        if self.stage in ("closed", "start") and arms_up and feet_apart:
            self.stage = "open"
        elif self.stage == "open" and not arms_up and not feet_apart:
            self.reps += 1
            if form_ok:
                self.correct_reps += 1
            self.stage = "closed"
            return True
        return False

    # ── High Knees ───────────────────────────────────────────────────
    # Count each knee drive: knee needs to rise to 80 % of hip height.
    def _update_high_knees(self, lm, form_ok):
        for side in ["left", "right"]:
            knee_y = lm.get(f"{side}_knee", {}).get("y")
            hip_y  = lm.get(f"{side}_hip",  {}).get("y")
            if knee_y is None or hip_y is None:
                continue
            key   = f"stage_{side}"
            stage = getattr(self, key, "down")
            # 80 % of the knee-raise distance (above hip = smaller y in image coords)
            # Full raise: knee_y < hip_y; 80 % threshold: knee_y < hip_y - 0.02 * 0.8
            raise_threshold = hip_y - 0.016   # 80 % of 0.02
            if stage == "down" and knee_y < raise_threshold:
                setattr(self, key, "up")
            elif stage == "up" and knee_y > hip_y + 0.032:  # 80 % of 0.04
                setattr(self, key, "down")
                self.reps += 1
                if form_ok:
                    self.correct_reps += 1
                return True
        return False

    def _update_mountain_climber(self, lm, form_ok):
        return self._update_high_knees(lm, form_ok)

    # ── Glute Bridge ─────────────────────────────────────────────────
    # Full range: ~130° (flat) → ~170° (hips lifted)
    def _update_glute_bridge(self, lm, form_ok):
        angle = self._ang("left_shoulder", "left_hip", "left_knee", lm)
        if angle is None:
            return False
        full_range   = 170 - 130                              # 40°
        up_trigger   = 130 + full_range * REP_THRESHOLD       # 80 % lifted
        down_trigger = 130 + full_range * (1 - REP_THRESHOLD) # 80 % returned

        if self.stage in ("down", "start") and angle >= up_trigger:
            self.stage = "up"
        elif self.stage == "up" and angle <= down_trigger:
            self.reps += 1
            if form_ok:
                self.correct_reps += 1
            self.stage = "down"
            return True
        return False

    # ── Calf Raise ───────────────────────────────────────────────────
    # Proxy: (knee_y - ankle_y). Full rise lowers this gap.
    # full up: ~0.26, full down: ~0.34.  80 % of 0.08 range = 0.064
    def _update_calf_raise(self, lm, form_ok):
        ankle_y = lm.get("left_ankle", {}).get("y")
        knee_y  = lm.get("left_knee",  {}).get("y")
        if ankle_y is None or knee_y is None:
            return False
        rise        = knee_y - ankle_y
        full_range  = 0.34 - 0.26          # 0.08
        up_trigger  = 0.34 - full_range * REP_THRESHOLD       # 80 % risen
        dn_trigger  = 0.34 - full_range * (1 - REP_THRESHOLD) # 80 % returned

        if self.stage in ("down", "start") and rise < up_trigger:
            self.stage = "up"
        elif self.stage == "up" and rise > dn_trigger:
            self.reps += 1
            if form_ok:
                self.correct_reps += 1
            self.stage = "down"
            return True
        return False

    # ── Wall Sit ─────────────────────────────────────────────────────
    # Time-based, not rep-based — always returns False
    def _update_wall_sit(self, lm, form_ok):
        return False

    # ── Burpee ───────────────────────────────────────────────────────
    # Detect full cycle: stand → plank → stand
    def _update_burpee(self, lm, form_ok):
        hip_y = lm.get("left_hip", {}).get("y")
        sh_y  = lm.get("left_shoulder", {}).get("y")
        if hip_y is None or sh_y is None:
            return False
        # Plank: hips drop toward floor level (higher y value)
        # 80 % threshold: 0.10 * 0.8 = 0.08
        in_plank = (hip_y > sh_y + 0.08)
        if self.stage in ("stand", "start") and in_plank:
            self.stage = "plank"
        elif self.stage == "plank" and not in_plank:
            self.reps += 1
            if form_ok:
                self.correct_reps += 1
            self.stage = "stand"
            return True
        return False

    # ── Sit-up ───────────────────────────────────────────────────────
    # Full range: ~160° (flat) → ~70° (upright)
    def _update_sit_up(self, lm, form_ok):
        angle = self._ang("left_shoulder", "left_hip", "left_knee", lm)
        if angle is None:
            return False
        full_range   = 160 - 70                               # 90°
        up_trigger   = 160 - full_range * REP_THRESHOLD       # 80 % up
        dn_trigger   = 160 - full_range * (1 - REP_THRESHOLD) # 80 % returned

        if self.stage in ("down", "start") and angle <= up_trigger:
            self.stage = "up"
        elif self.stage == "up" and angle >= dn_trigger:
            self.reps += 1
            if form_ok:
                self.correct_reps += 1
            self.stage = "down"
            return True
        return False

    # ── Crunch ───────────────────────────────────────────────────────
    # Full range: ~155° (flat) → ~100° (crunch peak)
    def _update_crunch(self, lm, form_ok):
        angle = self._ang("left_shoulder", "left_hip", "left_knee", lm)
        if angle is None:
            return False
        full_range   = 155 - 100
        up_trigger   = 155 - full_range * REP_THRESHOLD
        dn_trigger   = 155 - full_range * (1 - REP_THRESHOLD)

        if self.stage in ("down", "start") and angle <= up_trigger:
            self.stage = "up"
        elif self.stage == "up" and angle >= dn_trigger:
            self.reps += 1
            if form_ok:
                self.correct_reps += 1
            self.stage = "down"
            return True
        return False

    # ── Plank ────────────────────────────────────────────────────────
    # Time-based in app.py; rep counter always returns False
    def _update_plank(self, lm, form_ok):
        return False
