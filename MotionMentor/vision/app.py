"""
app.py
Flask REST server for the MotionMentor Computer Vision service.

This service is deliberately independent from the Node/Express backend:
the Node backend proxies webcam frames here, and this service is the only
place that runs OpenCV + MediaPipe Pose. It never talks to the LLM or the
database directly -- it only returns structured JSON (landmarks, rep count,
form errors) which the Node backend then turns into coaching language and
persists to MongoDB.

Endpoints
---------
GET  /health
POST /session/start        {session_id, exercise, difficulty}
POST /analyze_frame        {session_id, image (base64 data URL)}
POST /session/end          {session_id}
"""

import time
import logging
from flask import Flask, request, jsonify
from flask_cors import CORS

from pose_detector import PoseDetector
from rep_counter import RepCounter
from form_analyzer import analyze as analyze_form
from feedback_messages import get_fallback_message

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("motionmentor-vision")

app = Flask(__name__)
CORS(app)

detector = PoseDetector()

# In-memory per-session state. For a production deployment this would move
# to Redis so the service can scale horizontally, but in-memory is fine for
# a single-process workout session service.
SESSIONS = {}

FEEDBACK_COOLDOWN_SECONDS = 4  # avoid repeating the same cue every frame

EXERCISE_LIST = [
    # General Fitness / Strength / Weight Management / Endurance
    "squat", "pushup", "lunge", "jumping_jack", "high_knees",
    "mountain_climber", "plank", "glute_bridge", "calf_raise",
    "burpee", "jump_squat", "skater_jump", "step_up", "marching_in_place",
    "incline_pushup", "wall_sit", "pike_pushup", "tricep_dip",
    "butt_kicks", "skater_step", "bird_dog",
    # Legacy / extra
    "bicep_curl", "shoulder_press", "sit_up", "crunch",
]

# Exercise keys that are CV-supported but don't have a dedicated rep-counter
# handler — they still get pose analysis and form scoring, just no rep state machine.
GENERIC_COUNTER_EXERCISES = {
    k for k in EXERCISE_LIST
    if k not in {
        "squat", "pushup", "lunge", "bicep_curl", "shoulder_press",
        "jumping_jack", "high_knees", "mountain_climber", "glute_bridge",
        "calf_raise", "wall_sit", "burpee", "sit_up", "crunch", "plank",
    }
}


@app.route("/health", methods=["GET"])
def health():
    return jsonify({"status": "ok", "service": "motionmentor-vision"})


@app.route("/session/start", methods=["POST"])
def session_start():
    data = request.get_json(force=True)
    session_id = data.get("session_id")
    exercise   = data.get("exercise", "")
    difficulty = data.get("difficulty", "beginner")

    if not session_id or not exercise:
        return jsonify({"error": "session_id and exercise are required"}), 400

    # Accept any exercise key — unknown ones get a generic rep counter
    SESSIONS[session_id] = {
        "exercise": exercise,
        "difficulty": difficulty,
        "counter": RepCounter(exercise, difficulty),
        "last_feedback_code": None,
        "last_feedback_time": 0,
        "good_frames": 0,
        "total_frames": 0,
        "plank_start_time": None,
        "plank_good_seconds": 0.0,
        "started_at": time.time(),
        "error_tally": {},
    }
    logger.info(f"Session started: {session_id} ({exercise}/{difficulty})")
    return jsonify({"ok": True})


@app.route("/analyze_frame", methods=["POST"])
def analyze_frame():
    data = request.get_json(force=True)
    session_id = data.get("session_id")
    image_b64 = data.get("image")

    session = SESSIONS.get(session_id)
    if session is None:
        return jsonify({"error": "unknown_session"}), 404
    if not image_b64:
        return jsonify({"error": "missing_image"}), 400

    frame = detector.decode_base64_image(image_b64)
    result = detector.process(frame)

    if result is None:
        return jsonify({
            "person_detected": False,
            "reps": session["counter"].reps,
            "correct_reps": session["counter"].correct_reps,
        })

    # all_lm → sent to frontend for full skeleton rendering
    # analysis_lm → used for form analysis and rep counting
    all_lm      = result["all"]
    analysis_lm = result["analysis"]
    exercise    = session["exercise"]
    difficulty  = session["difficulty"]

    errors   = analyze_form(exercise, analysis_lm, difficulty)
    session["total_frames"] += 1
    form_ok = len(errors) == 0
    if form_ok:
        session["good_frames"] += 1

    for e in errors:
        session["error_tally"][e["code"]] = session["error_tally"].get(e["code"], 0) + 1

    # Plank and wall_sit are time-based rather than rep-based.
    if exercise in ("plank", "wall_sit"):
        now = time.time()
        if session["plank_start_time"] is None:
            session["plank_start_time"] = now
        else:
            dt = now - session["plank_start_time"]
            session["plank_start_time"] = now
            if form_ok:
                session["plank_good_seconds"] += dt
        rep_completed = False
    else:
        rep_completed = session["counter"].update(analysis_lm, form_ok)

    # Decide what feedback (if any) to surface this frame, with cooldown.
    feedback_code = None
    feedback_text = None
    now = time.time()
    if rep_completed:
        feedback_code = "great_rep"
    elif errors:
        # surface the most severe error
        severity_rank = {"high": 3, "moderate": 2, "low": 1}
        worst = max(errors, key=lambda e: severity_rank.get(e["severity"], 0))
        feedback_code = worst["code"]
    elif form_ok and session["total_frames"] % 45 == 0:
        feedback_code = "good_form"

    if feedback_code:
        cooldown_ok = (
            feedback_code != session["last_feedback_code"]
            or (now - session["last_feedback_time"]) > FEEDBACK_COOLDOWN_SECONDS
        )
        if cooldown_ok:
            feedback_text = get_fallback_message(feedback_code)
            session["last_feedback_code"] = feedback_code
            session["last_feedback_time"] = now
        else:
            feedback_code = None

    form_score = round((session["good_frames"] / session["total_frames"]) * 100) \
        if session["total_frames"] else 100

    return jsonify({
        "person_detected": True,
        "landmarks": all_lm,          # full 33 landmarks for frontend skeleton
        "exercise": exercise,
        "stage": session["counter"].stage,
        "rep_completed": rep_completed,
        "reps": session["counter"].reps,
        "correct_reps": session["counter"].correct_reps,
        "form_errors": errors,
        "form_score": form_score,
        "feedback_code": feedback_code,
        "feedback_text": feedback_text,
        "plank_seconds": round(session["plank_good_seconds"], 1) if exercise in ("plank","wall_sit") else None,
    })


@app.route("/session/end", methods=["POST"])
def session_end():
    data = request.get_json(force=True)
    session_id = data.get("session_id")
    session = SESSIONS.pop(session_id, None)
    if session is None:
        return jsonify({"error": "unknown_session"}), 404

    duration = round(time.time() - session["started_at"])
    form_score = round((session["good_frames"] / session["total_frames"]) * 100) \
        if session["total_frames"] else 100

    top_error = None
    if session["error_tally"]:
        top_error = max(session["error_tally"].items(), key=lambda kv: kv[1])[0]

    summary = {
        "exercise": session["exercise"],
        "difficulty": session["difficulty"],
        "reps": session["counter"].reps,
        "correct_reps": session["counter"].correct_reps,
        "form_score": form_score,
        "duration_seconds": duration,
        "top_error": top_error,
        "error_tally": session["error_tally"],
        "plank_seconds": round(session["plank_good_seconds"], 1) if session["exercise"] in ("plank","wall_sit") else None,
    }
    logger.info(f"Session ended: {session_id} -> {summary}")
    return jsonify(summary)


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5001, debug=True)
