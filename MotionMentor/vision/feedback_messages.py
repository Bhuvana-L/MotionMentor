"""
feedback_messages.py
Predefined coaching cues for every error code.
Used as immediate fallback when LLM is unavailable or too slow.
"""

MESSAGES = {
    # Form errors
    "insufficient_depth":       "Go a little deeper — aim for parallel.",
    "knees_moving_inward":      "Push your knees out — keep them aligned with your feet.",
    "excessive_forward_lean":   "Keep your chest up and back straight.",
    "uneven_movement":          "Move both sides equally — focus on balance.",
    "hips_too_high":            "Lower your hips — keep your body in a straight line.",
    "hips_too_low":             "Lift your hips slightly — straight line from head to heels.",
    "poor_body_alignment":      "Engage your core — keep your body straight.",
    "incorrect_knee_position":  "Keep your knee directly over your ankle.",
    "imbalance":                "Slow down and distribute your weight evenly.",
    "excessive_elbow_movement": "Pin your elbows to your sides.",
    "incomplete_range_of_motion": "Complete the full movement — top to bottom.",
    "uneven_arms":              "Both arms should move together at the same speed.",

    # Positive feedback
    "great_rep":   "Great rep! Keep it going.",
    "good_form":   "Good form. Keep going.",

    # Coaching prompts
    "no_person":   "Step back so your full body is visible.",
    "get_ready":   "Get into position when you're ready.",
    "well_done":   "Excellent work! Session complete.",
}

_FALLBACK = "Stay focused and keep good form."


def get_fallback_message(code: str) -> str:
    return MESSAGES.get(code, _FALLBACK)
