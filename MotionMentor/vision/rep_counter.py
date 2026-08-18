"""
rep_counter.py
Exercise-specific state machines for rep counting.

A rep is counted only on a complete movement cycle.
correct_reps is incremented only if form_ok=True on the completing frame.
"""

from pose_detector import PoseDetector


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

    # ── Squat ────────────────────────────────────────────────────────
    def _update_squat(self, lm, form_ok):
        angle = self._ang("left_hip","left_knee","left_ankle", lm)
        if angle is None:
            return False
        if self.stage == "up" and angle < 110:
            self.stage = "down"
        elif self.stage in ("down","start") and angle > 162:
            if self.stage == "down":
                self.reps += 1
                if form_ok: self.correct_reps += 1
                self.stage = "up"
                return True
            self.stage = "up"
        return False

    # ── Push-up ──────────────────────────────────────────────────────
    def _update_pushup(self, lm, form_ok):
        angle = self._ang("left_shoulder","left_elbow","left_wrist", lm)
        if angle is None:
            return False
        if self.stage in ("up","start") and angle < 95:
            self.stage = "down"
        elif self.stage == "down" and angle > 155:
            self.reps += 1
            if form_ok: self.correct_reps += 1
            self.stage = "up"
            return True
        return False

    # ── Lunge ────────────────────────────────────────────────────────
    def _update_lunge(self, lm, form_ok):
        angle = self._ang("left_hip","left_knee","left_ankle", lm)
        if angle is None:
            return False
        if self.stage in ("up","start") and angle < 105:
            self.stage = "down"
        elif self.stage == "down" and angle > 162:
            self.reps += 1
            if form_ok: self.correct_reps += 1
            self.stage = "up"
            return True
        return False

    # ── Bicep Curl ───────────────────────────────────────────────────
    def _update_bicep_curl(self, lm, form_ok):
        angle = self._ang("left_shoulder","left_elbow","left_wrist", lm)
        if angle is None:
            return False
        if self.stage in ("extended","start") and angle < 50:
            self.stage = "curled"
        elif self.stage == "curled" and angle > 150:
            self.reps += 1
            if form_ok: self.correct_reps += 1
            self.stage = "extended"
            return True
        return False

    # ── Shoulder Press ───────────────────────────────────────────────
    def _update_shoulder_press(self, lm, form_ok):
        angle = self._ang("left_shoulder","left_elbow","left_wrist", lm)
        if angle is None:
            return False
        if self.stage in ("down","start") and angle > 155:
            self.stage = "up"
        elif self.stage == "up" and angle < 100:
            self.reps += 1
            if form_ok: self.correct_reps += 1
            self.stage = "down"
            return True
        return False

    # ── Jumping Jack ─────────────────────────────────────────────────
    def _update_jumping_jack(self, lm, form_ok):
        if "left_wrist" not in lm or "right_wrist" not in lm:
            return False
        # Arms overhead = wrist y significantly above shoulder y
        l_wrist_y = lm["left_wrist"]["y"]
        l_sh_y    = lm.get("left_shoulder", {}).get("y", 0.5)
        feet_apart = False
        if "left_ankle" in lm and "right_ankle" in lm:
            feet_apart = abs(lm["left_ankle"]["x"] - lm["right_ankle"]["x"]) > 0.20

        arms_up = l_wrist_y < (l_sh_y - 0.08)
        if self.stage in ("closed","start") and arms_up and feet_apart:
            self.stage = "open"
        elif self.stage == "open" and not arms_up and not feet_apart:
            self.reps += 1
            if form_ok: self.correct_reps += 1
            self.stage = "closed"
            return True
        return False

    # ── High Knees ───────────────────────────────────────────────────
    def _update_high_knees(self, lm, form_ok):
        for side in ["left","right"]:
            knee_y = lm.get(f"{side}_knee", {}).get("y")
            hip_y  = lm.get(f"{side}_hip",  {}).get("y")
            if knee_y is None or hip_y is None:
                continue
            key = f"stage_{side}"
            stage = getattr(self, key, "down")
            if stage == "down" and knee_y < hip_y - 0.02:
                setattr(self, key, "up")
            elif stage == "up" and knee_y > hip_y + 0.04:
                setattr(self, key, "down")
                self.reps += 1
                if form_ok: self.correct_reps += 1
                return True
        return False

    def _update_mountain_climber(self, lm, form_ok):
        return self._update_high_knees(lm, form_ok)

    # ── Glute Bridge ─────────────────────────────────────────────────
    def _update_glute_bridge(self, lm, form_ok):
        angle = self._ang("left_shoulder","left_hip","left_knee", lm)
        if angle is None:
            return False
        if self.stage in ("down","start") and angle > 160:
            self.stage = "up"
        elif self.stage == "up" and angle < 140:
            self.reps += 1
            if form_ok: self.correct_reps += 1
            self.stage = "down"
            return True
        return False

    # ── Calf Raise ───────────────────────────────────────────────────
    def _update_calf_raise(self, lm, form_ok):
        # Use ankle vs knee vertical position as proxy for rise
        ankle_y = lm.get("left_ankle", {}).get("y")
        knee_y  = lm.get("left_knee",  {}).get("y")
        if ankle_y is None or knee_y is None:
            return False
        rise = knee_y - ankle_y  # positive = ankle below knee (normal)
        if self.stage in ("down","start") and rise < 0.28:
            self.stage = "up"
        elif self.stage == "up" and rise > 0.32:
            self.reps += 1
            if form_ok: self.correct_reps += 1
            self.stage = "down"
            return True
        return False

    # ── Wall Sit ─────────────────────────────────────────────────────
    def _update_wall_sit(self, lm, form_ok):
        # Time-based, not rep-based — always returns False
        return False

    # ── Burpee ───────────────────────────────────────────────────────
    def _update_burpee(self, lm, form_ok):
        # Detect full cycle: stand → plank → stand
        hip_y = lm.get("left_hip", {}).get("y")
        sh_y  = lm.get("left_shoulder", {}).get("y")
        kn_y  = lm.get("left_knee", {}).get("y")
        if hip_y is None or sh_y is None:
            return False
        # If hips are at floor level (high y) → plank phase
        in_plank = (hip_y > sh_y + 0.10)
        if self.stage in ("stand","start") and in_plank:
            self.stage = "plank"
        elif self.stage == "plank" and not in_plank:
            self.reps += 1
            if form_ok: self.correct_reps += 1
            self.stage = "stand"
            return True
        return False

    # ── Sit-up ───────────────────────────────────────────────────────
    def _update_sit_up(self, lm, form_ok):
        angle = self._ang("left_shoulder","left_hip","left_knee", lm)
        if angle is None:
            return False
        if self.stage in ("down","start") and angle < 90:
            self.stage = "up"
        elif self.stage == "up" and angle > 155:
            self.reps += 1
            if form_ok: self.correct_reps += 1
            self.stage = "down"
            return True
        return False

    # ── Crunch ───────────────────────────────────────────────────────
    def _update_crunch(self, lm, form_ok):
        angle = self._ang("left_shoulder","left_hip","left_knee", lm)
        if angle is None:
            return False
        if self.stage in ("down","start") and angle < 120:
            self.stage = "up"
        elif self.stage == "up" and angle > 155:
            self.reps += 1
            if form_ok: self.correct_reps += 1
            self.stage = "down"
            return True
        return False

    # ── Plank ────────────────────────────────────────────────────────
    def _update_plank(self, lm, form_ok):
        # Time-based in app.py; rep counter always returns False
        return False
