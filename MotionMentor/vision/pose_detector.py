"""
pose_detector.py
Wraps MediaPipe Pose to extract ALL 33 body landmarks from a video frame.
Sends complete landmark data to frontend for accurate full-body skeleton.
"""

import base64
import math
import numpy as np
import cv2
import mediapipe as mp

mp_pose   = mp.solutions.pose
mp_drawing = mp.solutions.drawing_utils

# All 33 MediaPipe landmarks by name
ALL_LANDMARKS = {
    "nose":                  mp_pose.PoseLandmark.NOSE,
    "left_eye_inner":        mp_pose.PoseLandmark.LEFT_EYE_INNER,
    "left_eye":              mp_pose.PoseLandmark.LEFT_EYE,
    "left_eye_outer":        mp_pose.PoseLandmark.LEFT_EYE_OUTER,
    "right_eye_inner":       mp_pose.PoseLandmark.RIGHT_EYE_INNER,
    "right_eye":             mp_pose.PoseLandmark.RIGHT_EYE,
    "right_eye_outer":       mp_pose.PoseLandmark.RIGHT_EYE_OUTER,
    "left_ear":              mp_pose.PoseLandmark.LEFT_EAR,
    "right_ear":             mp_pose.PoseLandmark.RIGHT_EAR,
    "mouth_left":            mp_pose.PoseLandmark.MOUTH_LEFT,
    "mouth_right":           mp_pose.PoseLandmark.MOUTH_RIGHT,
    "left_shoulder":         mp_pose.PoseLandmark.LEFT_SHOULDER,
    "right_shoulder":        mp_pose.PoseLandmark.RIGHT_SHOULDER,
    "left_elbow":            mp_pose.PoseLandmark.LEFT_ELBOW,
    "right_elbow":           mp_pose.PoseLandmark.RIGHT_ELBOW,
    "left_wrist":            mp_pose.PoseLandmark.LEFT_WRIST,
    "right_wrist":           mp_pose.PoseLandmark.RIGHT_WRIST,
    "left_pinky":            mp_pose.PoseLandmark.LEFT_PINKY,
    "right_pinky":           mp_pose.PoseLandmark.RIGHT_PINKY,
    "left_index":            mp_pose.PoseLandmark.LEFT_INDEX,
    "right_index":           mp_pose.PoseLandmark.RIGHT_INDEX,
    "left_thumb":            mp_pose.PoseLandmark.LEFT_THUMB,
    "right_thumb":           mp_pose.PoseLandmark.RIGHT_THUMB,
    "left_hip":              mp_pose.PoseLandmark.LEFT_HIP,
    "right_hip":             mp_pose.PoseLandmark.RIGHT_HIP,
    "left_knee":             mp_pose.PoseLandmark.LEFT_KNEE,
    "right_knee":            mp_pose.PoseLandmark.RIGHT_KNEE,
    "left_ankle":            mp_pose.PoseLandmark.LEFT_ANKLE,
    "right_ankle":           mp_pose.PoseLandmark.RIGHT_ANKLE,
    "left_heel":             mp_pose.PoseLandmark.LEFT_HEEL,
    "right_heel":            mp_pose.PoseLandmark.RIGHT_HEEL,
    "left_foot_index":       mp_pose.PoseLandmark.LEFT_FOOT_INDEX,
    "right_foot_index":      mp_pose.PoseLandmark.RIGHT_FOOT_INDEX,
}

# Subset used for form analysis / rep counting (same as before)
ANALYSIS_LANDMARKS = {
    "nose", "left_shoulder", "right_shoulder",
    "left_elbow", "right_elbow", "left_wrist", "right_wrist",
    "left_hip", "right_hip", "left_knee", "right_knee",
    "left_ankle", "right_ankle",
}


class PoseDetector:
    def __init__(self, min_detection_confidence=0.65, min_tracking_confidence=0.65):
        self.pose = mp_pose.Pose(
            static_image_mode=False,
            model_complexity=2,          # use highest accuracy model
            smooth_landmarks=True,
            enable_segmentation=False,
            min_detection_confidence=min_detection_confidence,
            min_tracking_confidence=min_tracking_confidence,
        )

    @staticmethod
    def decode_base64_image(b64_string):
        if "," in b64_string:
            b64_string = b64_string.split(",", 1)[1]
        img_bytes = base64.b64decode(b64_string)
        np_arr   = np.frombuffer(img_bytes, np.uint8)
        frame    = cv2.imdecode(np_arr, cv2.IMREAD_COLOR)
        return frame

    def process(self, frame_bgr):
        """
        Run pose estimation on a BGR frame.
        Returns dict with:
          - 'all':      all 33 landmarks {name: {x,y,z,visibility}}
          - 'analysis': subset used for form analysis (backwards compat)
        Or None if no person detected.
        """
        if frame_bgr is None:
            return None
        frame_rgb = cv2.cvtColor(frame_bgr, cv2.COLOR_BGR2RGB)
        results   = self.pose.process(frame_rgb)
        if not results.pose_landmarks:
            return None

        all_lm = {}
        for name, idx in ALL_LANDMARKS.items():
            lm = results.pose_landmarks.landmark[idx]
            all_lm[name] = {
                "x": round(lm.x, 5),
                "y": round(lm.y, 5),
                "z": round(lm.z, 5),
                "visibility": round(lm.visibility, 3),
            }

        # Subset for form / rep analysis
        analysis_lm = {k: v for k, v in all_lm.items() if k in ANALYSIS_LANDMARKS}

        return {"all": all_lm, "analysis": analysis_lm}

    def close(self):
        self.pose.close()


# ── Geometry helpers ─────────────────────────────────────────────────────────

def calculate_angle(a, b, c):
    """Angle at b formed by a-b-c, in degrees."""
    a = np.array([a["x"], a["y"]])
    b = np.array([b["x"], b["y"]])
    c = np.array([c["x"], c["y"]])
    ba = a - b
    bc = c - b
    cos = np.dot(ba, bc) / (np.linalg.norm(ba) * np.linalg.norm(bc) + 1e-6)
    return float(np.degrees(np.arccos(np.clip(cos, -1.0, 1.0))))


def vertical_lean_angle(top, bottom):
    dx = bottom["x"] - top["x"]
    dy = bottom["y"] - top["y"]
    return math.degrees(math.atan2(abs(dx), abs(dy) + 1e-6))


def euclidean_distance(a, b):
    return math.hypot(a["x"] - b["x"], a["y"] - b["y"])


def midpoint(a, b):
    return {"x": (a["x"] + b["x"]) / 2, "y": (a["y"] + b["y"]) / 2}


def average_visibility(landmarks, names):
    vis = [landmarks[n]["visibility"] for n in names if n in landmarks]
    return sum(vis) / len(vis) if vis else 0


# Attach as static methods on PoseDetector for backwards compat
PoseDetector.calculate_angle    = staticmethod(calculate_angle)
PoseDetector.vertical_lean_angle = staticmethod(vertical_lean_angle)
PoseDetector.euclidean_distance  = staticmethod(euclidean_distance)
PoseDetector.midpoint            = staticmethod(midpoint)
PoseDetector.average_visibility  = staticmethod(average_visibility)
