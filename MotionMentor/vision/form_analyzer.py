"""
form_analyzer.py
Exercise-specific form analysis.
Each handler returns a list of {code, severity} dicts.
Severity: "high" | "moderate" | "low"
"""

from pose_detector import PoseDetector


def analyze(exercise: str, landmarks: dict, difficulty: str = "beginner") -> list:
    handler = _HANDLERS.get(exercise)
    if not handler:
        return []
    return handler(landmarks, difficulty)


# ── Helpers ──────────────────────────────────────────────────────────────────

def _angle(a, b, c, lm):
    """Angle at joint b."""
    if not all(k in lm for k in [a, b, c]):
        return None
    return PoseDetector.calculate_angle(lm[a], lm[b], lm[c])


def _vis(names, lm, threshold=0.4):
    """True if all named landmarks are visible."""
    return all(lm.get(n, {}).get("visibility", 0) > threshold for n in names)


def _depth_margin(difficulty):
    return {"beginner": 15, "intermediate": 8, "advanced": 0}.get(difficulty, 10)


# ── Squat ─────────────────────────────────────────────────────────────────────

def _squat(lm, difficulty):
    errors = []
    margin = _depth_margin(difficulty)

    if not _vis(["left_hip","left_knee","left_ankle","right_hip","right_knee","right_ankle"], lm):
        return errors

    l_knee_angle = _angle("left_hip","left_knee","left_ankle", lm)
    r_knee_angle = _angle("right_hip","right_knee","right_ankle", lm)

    if l_knee_angle and l_knee_angle > (115 + margin):
        errors.append({"code": "insufficient_depth", "severity": "moderate"})

    # Valgus: knees cave inward (knee x closer to midline than ankle x)
    if "left_knee" in lm and "left_ankle" in lm and "right_knee" in lm and "right_ankle" in lm:
        l_valgus = lm["left_knee"]["x"] - lm["left_ankle"]["x"]
        r_valgus = lm["right_ankle"]["x"] - lm["right_knee"]["x"]
        if l_valgus > 0.07 or r_valgus > 0.07:
            errors.append({"code": "knees_moving_inward", "severity": "high"})

    # Forward lean (torso vertical angle)
    if "left_shoulder" in lm and "left_hip" in lm:
        lean = PoseDetector.vertical_lean_angle(lm["left_shoulder"], lm["left_hip"])
        if lean > 38:
            errors.append({"code": "excessive_forward_lean", "severity": "moderate"})

    # Asymmetry
    if l_knee_angle and r_knee_angle and abs(l_knee_angle - r_knee_angle) > 22:
        errors.append({"code": "uneven_movement", "severity": "low"})

    return errors


# ── Push-up ───────────────────────────────────────────────────────────────────

def _pushup(lm, difficulty):
    errors = []

    if not _vis(["left_shoulder","left_hip","left_ankle","left_elbow","left_wrist"], lm):
        return errors

    body_angle = _angle("left_shoulder","left_hip","left_ankle", lm)
    if body_angle:
        if body_angle < 152:
            if lm["left_hip"]["y"] < lm["left_shoulder"]["y"] - 0.04:
                errors.append({"code": "hips_too_high", "severity": "moderate"})
            else:
                errors.append({"code": "hips_too_low", "severity": "moderate"})
        if body_angle < 140:
            errors.append({"code": "poor_body_alignment", "severity": "high"})

    elbow_angle = _angle("left_shoulder","left_elbow","left_wrist", lm)
    margin = _depth_margin(difficulty)
    if elbow_angle and elbow_angle > (100 + margin):
        errors.append({"code": "insufficient_depth", "severity": "moderate"})

    return errors


# ── Lunge ─────────────────────────────────────────────────────────────────────

def _lunge(lm, difficulty):
    errors = []
    margin = _depth_margin(difficulty)

    # Use whichever leg is forward (lower knee angle = front leg)
    for side in [("left","right"), ("right","left")]:
        front, back = side
        fa = _angle(f"{front}_hip",  f"{front}_knee",  f"{front}_ankle", lm)
        ba = _angle(f"{back}_hip",   f"{back}_knee",   f"{back}_ankle",  lm)
        if not fa or not ba:
            continue

        if fa > (105 + margin):
            errors.append({"code": "insufficient_depth", "severity": "moderate"})
            break

        # Knee past ankle (x-axis)
        if f"{front}_knee" in lm and f"{front}_ankle" in lm:
            knee_x  = lm[f"{front}_knee"]["x"]
            ankle_x = lm[f"{front}_ankle"]["x"]
            if abs(knee_x - ankle_x) > 0.10:
                errors.append({"code": "incorrect_knee_position", "severity": "high"})
        break

    if "left_shoulder" in lm and "left_hip" in lm:
        lean = PoseDetector.vertical_lean_angle(lm["left_shoulder"], lm["left_hip"])
        if lean > 30:
            errors.append({"code": "excessive_forward_lean", "severity": "moderate"})

    return errors


# ── Bicep Curl ────────────────────────────────────────────────────────────────

def _bicep_curl(lm, difficulty):
    errors = []

    for side in ["left", "right"]:
        el = f"{side}_elbow"
        sh = f"{side}_shoulder"
        wr = f"{side}_wrist"
        if not _vis([el, sh, wr], lm):
            continue

        # Elbow drift forward
        if abs(lm[el]["x"] - lm[sh]["x"]) > 0.12:
            errors.append({"code": "excessive_elbow_movement", "severity": "moderate"})
            break

        angle = _angle(sh, el, wr, lm)
        if angle and 60 < angle < 140:
            errors.append({"code": "incomplete_range_of_motion", "severity": "low"})

    l_angle = _angle("left_shoulder","left_elbow","left_wrist", lm)
    r_angle = _angle("right_shoulder","right_elbow","right_wrist", lm)
    if l_angle and r_angle and abs(l_angle - r_angle) > 30:
        errors.append({"code": "uneven_arms", "severity": "moderate"})

    return errors


# ── Shoulder Press ────────────────────────────────────────────────────────────

def _shoulder_press(lm, difficulty):
    errors = []
    margin = _depth_margin(difficulty)

    l_angle = _angle("left_shoulder","left_elbow","left_wrist", lm)
    r_angle = _angle("right_shoulder","right_elbow","right_wrist", lm)

    for angle in [l_angle, r_angle]:
        if angle and angle < (150 - margin):
            errors.append({"code": "insufficient_depth", "severity": "moderate"})
            break

    if l_angle and r_angle and abs(l_angle - r_angle) > 25:
        errors.append({"code": "uneven_arms", "severity": "moderate"})

    return errors


# ── Jumping Jack ──────────────────────────────────────────────────────────────

def _jumping_jack(lm, difficulty):
    errors = []
    if not _vis(["left_wrist","right_wrist"], lm):
        return errors

    # Arms should reach overhead: wrist y should be above (lower y) shoulder y
    l_wrist_y = lm.get("left_wrist", {}).get("y", 1)
    r_wrist_y = lm.get("right_wrist", {}).get("y", 1)
    l_sh_y    = lm.get("left_shoulder", {}).get("y", 0.5)
    r_sh_y    = lm.get("right_shoulder", {}).get("y", 0.5)

    if abs(l_wrist_y - r_wrist_y) > 0.14:
        errors.append({"code": "uneven_movement", "severity": "low"})

    return errors


# ── High Knees ────────────────────────────────────────────────────────────────

def _high_knees(lm, difficulty):
    errors = []
    if not _vis(["left_knee","right_knee","left_hip","right_hip"], lm):
        return errors

    # At least one knee should be raised above hip level
    l_knee_y = lm["left_knee"]["y"]
    r_knee_y = lm["right_knee"]["y"]
    l_hip_y  = lm["left_hip"]["y"]
    r_hip_y  = lm["right_hip"]["y"]

    # In normalised coords, smaller y = higher position
    both_low = (l_knee_y > l_hip_y + 0.12) and (r_knee_y > r_hip_y + 0.12)
    if both_low:
        errors.append({"code": "insufficient_depth", "severity": "low"})

    return errors


# ── Mountain Climber ──────────────────────────────────────────────────────────

def _mountain_climber(lm, difficulty):
    errors = []
    if not _vis(["left_shoulder","left_hip","left_ankle"], lm):
        return errors

    body_angle = _angle("left_shoulder","left_hip","left_ankle", lm)
    if body_angle and body_angle < 150:
        errors.append({"code": "poor_body_alignment", "severity": "moderate"})

    # Hips should stay level (not raised)
    if "left_hip" in lm and "left_shoulder" in lm:
        hip_y = lm["left_hip"]["y"]
        sh_y  = lm["left_shoulder"]["y"]
        if hip_y < sh_y - 0.06:
            errors.append({"code": "hips_too_high", "severity": "moderate"})

    return errors


# ── Plank ─────────────────────────────────────────────────────────────────────

def _plank(lm, difficulty):
    errors = []
    if not _vis(["left_shoulder","left_hip","left_ankle"], lm):
        return errors

    body_angle = _angle("left_shoulder","left_hip","left_ankle", lm)
    if body_angle:
        if body_angle < 158:
            hip_y = lm["left_hip"]["y"]
            sh_y  = lm["left_shoulder"]["y"]
            if hip_y < sh_y - 0.04:
                errors.append({"code": "hips_too_high", "severity": "moderate"})
            elif hip_y > sh_y + 0.04:
                errors.append({"code": "hips_too_low", "severity": "moderate"})
        if body_angle < 145:
            errors.append({"code": "poor_body_alignment", "severity": "high"})

    return errors


# ── Glute Bridge ──────────────────────────────────────────────────────────────

def _glute_bridge(lm, difficulty):
    errors = []
    margin = _depth_margin(difficulty)

    l_angle = _angle("left_shoulder","left_hip","left_knee", lm)
    r_angle = _angle("right_shoulder","right_hip","right_knee", lm)

    for angle in [l_angle, r_angle]:
        if angle and angle < (155 - margin):
            errors.append({"code": "insufficient_depth", "severity": "moderate"})
            break

    if l_angle and r_angle and abs(l_angle - r_angle) > 20:
        errors.append({"code": "uneven_movement", "severity": "low"})

    return errors


# ── Calf Raise ────────────────────────────────────────────────────────────────

def _calf_raise(lm, difficulty):
    # Calf raise is hard to assess without foot visibility; minimal checks
    errors = []
    if "left_shoulder" in lm and "left_hip" in lm:
        lean = PoseDetector.vertical_lean_angle(lm["left_shoulder"], lm["left_hip"])
        if lean > 20:
            errors.append({"code": "excessive_forward_lean", "severity": "low"})
    return errors


# ── Wall Sit ──────────────────────────────────────────────────────────────────

def _wall_sit(lm, difficulty):
    errors = []
    margin = _depth_margin(difficulty)
    l_knee = _angle("left_hip","left_knee","left_ankle", lm)
    r_knee = _angle("right_hip","right_knee","right_ankle", lm)
    for angle in [l_knee, r_knee]:
        if angle and (angle < 75 or angle > 105 + margin):
            errors.append({"code": "insufficient_depth", "severity": "moderate"})
            break
    return errors


# ── Burpee ────────────────────────────────────────────────────────────────────

def _burpee(lm, difficulty):
    # Reuse plank check for the floor phase
    return _plank(lm, difficulty)


# ── Sit-up ────────────────────────────────────────────────────────────────────

def _sit_up(lm, difficulty):
    errors = []
    # Detect if still lying too flat (hip angle too large = not sitting up)
    hip_angle = _angle("left_shoulder","left_hip","left_knee", lm)
    if hip_angle and hip_angle > 160:
        errors.append({"code": "insufficient_depth", "severity": "low"})
    return errors


# ── Crunch ────────────────────────────────────────────────────────────────────

def _crunch(lm, difficulty):
    return _sit_up(lm, difficulty)  # same check, smaller range


# ── Dispatch table ────────────────────────────────────────────────────────────

_HANDLERS = {
    "squat":           _squat,
    "pushup":          _pushup,
    "lunge":           _lunge,
    "bicep_curl":      _bicep_curl,
    "shoulder_press":  _shoulder_press,
    "jumping_jack":    _jumping_jack,
    "high_knees":      _high_knees,
    "mountain_climber":_mountain_climber,
    "plank":           _plank,
    "glute_bridge":    _glute_bridge,
    "calf_raise":      _calf_raise,
    "wall_sit":        _wall_sit,
    "burpee":          _burpee,
    "sit_up":          _sit_up,
    "crunch":          _crunch,
}
