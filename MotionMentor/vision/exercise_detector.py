"""
exercise_detector.py
Optional helper that guesses which exercise is being performed from a short
window of recent landmark frames, using simple movement-pattern heuristics
(joint velocity + relative positions) rather than a trained classifier.

In the primary flow the user explicitly selects an exercise on the
"Exercise Selection" screen, so this module is not required for the app to
function -- it exists so /analyze_frame can optionally be called in
"auto-detect" mode, and so a real trained classifier can be dropped in here
later without changing the REST contract.
"""

from pose_detector import calculate_angle, euclidean_distance

EXERCISES = [
    "squat", "pushup", "lunge", "jumping_jack", "high_knees",
    "mountain_climber", "bicep_curl", "shoulder_press", "plank", "glute_bridge",
]


def guess_exercise(landmark_history):
    """
    landmark_history: list of the last N landmark dicts (most recent last).
    Returns the best-guess exercise name, using coarse rules. This is a
    placeholder heuristic intended to be replaced by a trained model later.
    """
    if len(landmark_history) < 5:
        return None

    latest = landmark_history[-1]
    hip, knee, ankle = latest["left_hip"], latest["left_knee"], latest["left_ankle"]
    shoulder, elbow, wrist = latest["left_shoulder"], latest["left_elbow"], latest["left_wrist"]

    knee_angle = calculate_angle(hip, knee, ankle)
    elbow_angle = calculate_angle(shoulder, elbow, wrist)
    body_angle = calculate_angle(shoulder, hip, ankle)

    # Roughly horizontal torso -> ground-based exercise
    if body_angle < 45 or abs(shoulder["y"] - hip["y"]) < 0.12:
        if elbow_angle < 120:
            return "pushup"
        return "plank"

    ankle_dist = euclidean_distance(latest["left_ankle"], latest["right_ankle"])
    wrist_above_shoulder = wrist["y"] < shoulder["y"]

    if wrist_above_shoulder and ankle_dist > 0.2:
        return "jumping_jack"
    if wrist_above_shoulder:
        return "shoulder_press"
    if knee_angle < 130:
        return "squat"
    if elbow_angle < 90:
        return "bicep_curl"

    return "squat"
