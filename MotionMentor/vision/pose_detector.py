"""
pose_detector.py
Wraps MediaPipe Pose Landmarker (Tasks API) — works on mediapipe 0.10.x
with Python 3.12, avoiding the legacy solution_base protobuf crash.
"""

import base64
import math
import os
import numpy as np
import cv2

import mediapipe as mp
from mediapipe.tasks import python as mp_tasks
from mediapipe.tasks.python import vision as mp_vision
from mediapipe.tasks.python.components.containers import landmark as mp_landmark

# All 33 landmark names in MediaPipe order
LANDMARK_NAMES = [
    "nose",
    "left_eye_inner","left_eye","left_eye_outer",
    "right_eye_inner","right_eye","right_eye_outer",
    "left_ear","right_ear",
    "mouth_left","mouth_right",
    "left_shoulder","right_shoulder",
    "left_elbow","right_elbow",
    "left_wrist","right_wrist",
    "left_pinky","right_pinky",
    "left_index","right_index",
    "left_thumb","right_thumb",
    "left_hip","right_hip",
    "left_knee","right_knee",
    "left_ankle","right_ankle",
    "left_heel","right_heel",
    "left_foot_index","right_foot_index",
]

ANALYSIS_LANDMARKS = {
    "nose","left_shoulder","right_shoulder",
    "left_elbow","right_elbow","left_wrist","right_wrist",
    "left_hip","right_hip","left_knee","right_knee",
    "left_ankle","right_ankle",
}

_MODEL_PATH = os.path.join(os.path.dirname(__file__), "pose_landmarker_full.task")


class PoseDetector:
    def __init__(self, min_detection_confidence=0.55, min_tracking_confidence=0.55):
        base_options = mp_tasks.BaseOptions(model_asset_path=_MODEL_PATH)
        options = mp_vision.PoseLandmarkerOptions(
            base_options=base_options,
            output_segmentation_masks=False,
            min_pose_detection_confidence=min_detection_confidence,
            min_pose_presence_confidence=min_detection_confidence,
            min_tracking_confidence=min_tracking_confidence,
            num_poses=1,
            running_mode=mp_vision.RunningMode.IMAGE,
        )
        self._landmarker = mp_vision.PoseLandmarker.create_from_options(options)

    @staticmethod
    def decode_base64_image(b64_string):
        if "," in b64_string:
            b64_string = b64_string.split(",", 1)[1]
        img_bytes = base64.b64decode(b64_string)
        np_arr    = np.frombuffer(img_bytes, np.uint8)
        return cv2.imdecode(np_arr, cv2.IMREAD_COLOR)

    def process(self, frame_bgr):
        """
        Run pose estimation.
        Returns dict with 'all' (33 landmarks) and 'analysis' (subset),
        or None if no person detected.
        """
        if frame_bgr is None:
            return None

        frame_rgb = cv2.cvtColor(frame_bgr, cv2.COLOR_BGR2RGB)
        mp_image  = mp.Image(image_format=mp.ImageFormat.SRGB, data=frame_rgb)
        result    = self._landmarker.detect(mp_image)

        if not result.pose_landmarks or len(result.pose_landmarks) == 0:
            return None

        # Use world landmarks for visibility, normalised for x/y
        norm_lms  = result.pose_landmarks[0]

        all_lm = {}
        for i, name in enumerate(LANDMARK_NAMES):
            if i >= len(norm_lms):
                continue
            lm = norm_lms[i]
            all_lm[name] = {
                "x":          round(float(lm.x), 5),
                "y":          round(float(lm.y), 5),
                "z":          round(float(lm.z), 5),
                "visibility": round(float(getattr(lm, "visibility", 1.0)), 3),
            }

        analysis_lm = {k: v for k, v in all_lm.items() if k in ANALYSIS_LANDMARKS}
        return {"all": all_lm, "analysis": analysis_lm}

    def close(self):
        self._landmarker.close()


# ── Geometry helpers ──────────────────────────────────────────────────────────

def calculate_angle(a, b, c):
    """Angle at b formed by a–b–c, in degrees."""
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


# Attach as static methods for backward-compat
PoseDetector.calculate_angle     = staticmethod(calculate_angle)
PoseDetector.vertical_lean_angle = staticmethod(vertical_lean_angle)
PoseDetector.euclidean_distance  = staticmethod(euclidean_distance)
PoseDetector.midpoint            = staticmethod(midpoint)
PoseDetector.average_visibility  = staticmethod(average_visibility)
