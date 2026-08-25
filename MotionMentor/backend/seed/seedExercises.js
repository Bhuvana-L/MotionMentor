/**
 * seedExercises.js  –  Full goal-based exercise library
 * 7 goals, 70+ exercises, flat targets (no levels).
 * Run:  node seed/seedExercises.js
 */
require("dotenv").config({ path: require("path").join(__dirname, "../.env") });
const mongoose = require("mongoose");
const Exercise = require("../models/Exercise");

const EXERCISES = [

  // ═══════════════════════════════════════════════════════
  //  GENERAL FITNESS
  // ═══════════════════════════════════════════════════════
  {
    key: "squat", name: "Squat", icon: "🦵",
    demoAnimation: "images/exercises/squats.gif",
    goals: ["general_fitness", "weight_management", "strength"],
    category: "lower_body", repBased: true, cvSupported: true,
    targets: { reps: 12, sets: 3, restSeconds: 60 },
    targetMuscles: ["Quadriceps", "Glutes", "Hamstrings", "Core"],
    instructions: [
      "Stand with feet shoulder-width apart, toes slightly out.",
      "Keep chest up and back straight throughout.",
      "Bend knees and push hips back until thighs are parallel to floor.",
      "Drive through heels to return to standing.",
    ],
    formRules: [
      "Knees track over toes — do not let them cave inward.",
      "Keep back straight — avoid excessive forward lean.",
      "Reach parallel depth for a full rep.",
    ],
    requiredLandmarks: ["left_hip","right_hip","left_knee","right_knee","left_ankle","right_ankle"],
  },
  {
    key: "jumping_jack", name: "Jumping Jack", icon: "⭐",
    demoAnimation: "images/exercises/jumping-jacks.gif",
    goals: ["general_fitness", "weight_management", "endurance"],
    category: "cardio", repBased: true, cvSupported: true,
    targets: { reps: 25, sets: 3, restSeconds: 40 },
    targetMuscles: ["Full Body", "Cardiovascular"],
    instructions: [
      "Start standing with feet together and arms at sides.",
      "Jump feet out to shoulder-width while raising arms overhead.",
      "Jump feet back together while lowering arms.",
      "Maintain a steady rhythm.",
    ],
    formRules: [
      "Arms should reach fully overhead on each rep.",
      "Land softly with knees slightly bent.",
    ],
    requiredLandmarks: ["left_shoulder","right_shoulder","left_wrist","right_wrist","left_ankle","right_ankle"],
  },
  {
    key: "lunge", name: "Lunge", icon: "🏃",
    demoAnimation: "images/exercises/Lunge.gif",
    goals: ["general_fitness", "weight_management", "strength"],
    category: "lower_body", repBased: true, cvSupported: true,
    targets: { reps: 10, sets: 3, restSeconds: 60 },
    targetMuscles: ["Quadriceps", "Glutes", "Hamstrings", "Balance"],
    instructions: [
      "Stand tall with feet together.",
      "Step forward with one foot and lower your back knee toward the floor.",
      "Front thigh should be parallel to floor, front knee over ankle.",
      "Push through front heel to return to standing.",
    ],
    formRules: [
      "Front knee must stay over the ankle, not past the toes.",
      "Torso stays upright — do not lean forward excessively.",
    ],
    requiredLandmarks: ["left_hip","right_hip","left_knee","right_knee","left_ankle","right_ankle"],
  },
  {
    key: "pushup", name: "Push-up", icon: "💪",
    demoAnimation: "images/exercises/pushup.gif",
    goals: ["general_fitness", "strength"],
    category: "upper_body", repBased: true, cvSupported: true,
    targets: { reps: 10, sets: 3, restSeconds: 60 },
    targetMuscles: ["Chest", "Triceps", "Shoulders", "Core"],
    instructions: [
      "Start in a high plank with hands slightly wider than shoulders.",
      "Keep body in a straight line from head to heels.",
      "Lower chest toward the floor by bending elbows.",
      "Push back up to the starting position.",
    ],
    formRules: [
      "Body must stay in a straight line — no sagging hips.",
      "Chest should come close to the floor on each rep.",
    ],
    requiredLandmarks: ["left_shoulder","right_shoulder","left_elbow","right_elbow","left_hip","right_hip"],
  },
  {
    key: "glute_bridge", name: "Glute Bridge", icon: "🍑",
    demoAnimation: "images/exercises/glute-bridge.gif",
    goals: ["general_fitness", "strength"],
    category: "lower_body", repBased: true, cvSupported: true,
    targets: { reps: 12, sets: 3, restSeconds: 45 },
    targetMuscles: ["Glutes", "Hamstrings", "Core"],
    instructions: [
      "Lie on your back with knees bent, feet flat on floor hip-width apart.",
      "Press through heels and lift hips until body forms a straight line.",
      "Squeeze glutes at the top.",
      "Lower hips back to the floor with control.",
    ],
    formRules: [
      "Do not hyperextend the lower back at the top.",
      "Feet stay flat — do not rise onto toes.",
    ],
    requiredLandmarks: ["left_hip","right_hip","left_knee","right_knee","left_shoulder","right_shoulder"],
  },
  {
    key: "mountain_climber", name: "Mountain Climber", icon: "🧗",
    demoAnimation: "images/exercises/mountain_climbers.gif",
    goals: ["general_fitness", "weight_management", "endurance"],
    category: "core", repBased: true, cvSupported: true,
    targets: { reps: 20, sets: 3, restSeconds: 45 },
    targetMuscles: ["Core", "Shoulders", "Hip Flexors", "Cardiovascular"],
    instructions: [
      "Start in a high plank position, hands under shoulders.",
      "Drive one knee toward your chest.",
      "Quickly switch legs in a running motion.",
      "Keep hips level and core tight throughout.",
    ],
    formRules: [
      "Hips must stay level — no bouncing up and down.",
      "Keep shoulders stacked directly over wrists.",
    ],
    requiredLandmarks: ["left_shoulder","right_shoulder","left_hip","right_hip","left_knee","right_knee"],
  },
  {
    key: "plank", name: "Plank", icon: "🪵",
    demoAnimation: "images/exercises/Plank.gif",
    goals: ["general_fitness", "strength"],
    category: "core", repBased: false, cvSupported: true,
    targets: { seconds: 30, sets: 3, restSeconds: 60 },
    targetMuscles: ["Core", "Shoulders", "Glutes"],
    instructions: [
      "Place forearms on the floor with elbows directly below shoulders.",
      "Extend legs behind you, resting on toes.",
      "Keep body in a straight line from head to heels.",
      "Hold the position, breathing steadily.",
    ],
    formRules: [
      "Hips must not sag or pike up.",
      "Gaze toward the floor — keep neck neutral.",
    ],
    requiredLandmarks: ["left_shoulder","right_shoulder","left_hip","right_hip","left_ankle","right_ankle"],
  },
  {
    key: "high_knees", name: "High Knees", icon: "🏃",
    demoAnimation: "images/exercises/high-knees.gif",
    goals: ["general_fitness", "weight_management", "endurance"],
    category: "cardio", repBased: true, cvSupported: true,
    targets: { reps: 20, sets: 3, restSeconds: 45 },
    targetMuscles: ["Hip Flexors", "Quadriceps", "Cardiovascular"],
    instructions: [
      "Stand with feet hip-width apart.",
      "Run in place, driving knees up to hip height.",
      "Pump arms in opposition to your legs.",
      "Maintain a tall posture throughout.",
    ],
    formRules: [
      "Knees must reach at least hip height for a full rep.",
      "Land on the balls of your feet — stay light.",
    ],
    requiredLandmarks: ["left_hip","right_hip","left_knee","right_knee"],
  },
  {
    key: "bird_dog", name: "Bird Dog", icon: "🐦",
    demoAnimation: "images/exercises/Bird_dog.gif",
    goals: ["general_fitness"],
    category: "core", repBased: true, cvSupported: true,
    targets: { reps: 10, sets: 3, restSeconds: 45 },
    targetMuscles: ["Core", "Lower Back", "Glutes", "Shoulders"],
    instructions: [
      "Start on hands and knees in a tabletop position.",
      "Extend one arm forward and the opposite leg back simultaneously.",
      "Hold briefly, then return to start.",
      "Alternate sides for each rep.",
    ],
    formRules: [
      "Keep hips square to the floor — no rotation.",
      "Extended limbs should be parallel to the floor.",
    ],
    requiredLandmarks: ["left_shoulder","right_shoulder","left_hip","right_hip","left_wrist","right_wrist"],
  },
  {
    key: "calf_raise", name: "Calf Raise", icon: "🦶",
    demoAnimation: "images/exercises/calf-raise.gif",
    goals: ["general_fitness", "strength"],
    category: "lower_body", repBased: true, cvSupported: true,
    targets: { reps: 15, sets: 3, restSeconds: 30 },
    targetMuscles: ["Calves", "Ankles"],
    instructions: [
      "Stand with feet hip-width apart.",
      "Rise up onto the balls of your feet as high as possible.",
      "Hold briefly at the top.",
      "Lower heels back to the floor with control.",
    ],
    formRules: [
      "Rise as high as possible on each rep.",
      "Lower fully — heels touch the floor.",
    ],
    requiredLandmarks: ["left_ankle","right_ankle","left_knee","right_knee"],
  },

  // ═══════════════════════════════════════════════════════
  //  WEIGHT MANAGEMENT
  // ═══════════════════════════════════════════════════════
  {
    key: "burpee", name: "Burpee", icon: "🔥",
    demoAnimation: "images/exercises/Burpee.gif",
    goals: ["weight_management", "endurance"],
    category: "hiit", repBased: true, cvSupported: true,
    targets: { reps: 8, sets: 3, restSeconds: 60 },
    targetMuscles: ["Full Body", "Cardiovascular"],
    instructions: [
      "Stand with feet shoulder-width apart.",
      "Drop into a squat and place hands on floor.",
      "Jump or step feet back to a plank position.",
      "Do a push-up, then jump feet forward and explode upward.",
    ],
    formRules: [
      "Keep core tight in the plank phase.",
      "Land softly from the jump — bend knees.",
    ],
    requiredLandmarks: ["left_shoulder","right_shoulder","left_hip","right_hip","left_knee","right_knee"],
  },
  {
    key: "jump_squat", name: "Jump Squat", icon: "⬆️",
    demoAnimation: "images/exercises/Jump-Squats.gif",
    goals: ["weight_management", "strength"],
    category: "hiit", repBased: true, cvSupported: true,
    targets: { reps: 10, sets: 3, restSeconds: 60 },
    targetMuscles: ["Quadriceps", "Glutes", "Calves", "Cardiovascular"],
    instructions: [
      "Stand with feet shoulder-width apart.",
      "Lower into a squat until thighs are parallel to floor.",
      "Explode upward, jumping as high as possible.",
      "Land softly and immediately lower into the next squat.",
    ],
    formRules: [
      "Land with soft knees — absorb impact through hips and knees.",
      "Maintain squat depth on every rep.",
    ],
    requiredLandmarks: ["left_hip","right_hip","left_knee","right_knee","left_ankle","right_ankle"],
  },
  {
    key: "skater_jump", name: "Skater Jump", icon: "⛸️",
    demoAnimation: "images/exercises/SkaterJump.gif",
    goals: ["weight_management", "endurance"],
    category: "hiit", repBased: true, cvSupported: true,
    targets: { reps: 16, sets: 3, restSeconds: 45 },
    targetMuscles: ["Glutes", "Abductors", "Quadriceps", "Cardiovascular"],
    instructions: [
      "Start standing, weight on your right foot.",
      "Leap to the left, landing on your left foot.",
      "Swing right leg behind you and touch the floor with your right hand.",
      "Leap back to the right and repeat.",
    ],
    formRules: [
      "Stay low throughout — bend the standing knee.",
      "Control landing — do not collapse inward.",
    ],
    requiredLandmarks: ["left_hip","right_hip","left_knee","right_knee","left_ankle","right_ankle"],
  },
  {
    key: "step_up", name: "Step-up", icon: "🪜",
    demoAnimation: "images/exercises/stepup.gif",
    goals: ["weight_management", "endurance"],
    category: "lower_body", repBased: true, cvSupported: true,
    targets: { reps: 10, sets: 3, restSeconds: 45 },
    targetMuscles: ["Quadriceps", "Glutes", "Hamstrings", "Balance"],
    instructions: [
      "Stand in front of a step or sturdy chair.",
      "Step up with your right foot, then bring left foot up.",
      "Step down with your right foot, then left.",
      "Alternate the leading foot each set.",
    ],
    formRules: [
      "Drive through the heel of the elevated foot.",
      "Keep torso upright — do not lean forward excessively.",
    ],
    requiredLandmarks: ["left_hip","right_hip","left_knee","right_knee","left_ankle","right_ankle"],
  },
  {
    key: "marching_in_place", name: "Marching in Place", icon: "🚶",
    demoAnimation: "images/exercises/Marching_in_place.gif",
    goals: ["weight_management", "endurance", "stress_relaxation"],
    category: "cardio", repBased: true, cvSupported: true,
    targets: { reps: 30, sets: 3, restSeconds: 30 },
    targetMuscles: ["Hip Flexors", "Quadriceps", "Cardiovascular"],
    instructions: [
      "Stand tall with feet hip-width apart.",
      "Lift one knee to hip height while swinging the opposite arm forward.",
      "Alternate legs at a steady walking or brisk pace.",
    ],
    formRules: [
      "Keep chest up and core engaged.",
      "Swing arms naturally to increase calorie burn.",
    ],
    requiredLandmarks: ["left_hip","right_hip","left_knee","right_knee"],
  },

  // ═══════════════════════════════════════════════════════
  //  STRENGTH & MUSCLE
  // ═══════════════════════════════════════════════════════
  {
    key: "incline_pushup", name: "Incline Push-up", icon: "📐",
    demoAnimation: "images/exercises/Incline-Pushups.gif",
    goals: ["strength"],
    category: "upper_body", repBased: true, cvSupported: true,
    targets: { reps: 12, sets: 3, restSeconds: 60 },
    targetMuscles: ["Chest", "Triceps", "Shoulders"],
    instructions: [
      "Place hands on an elevated surface (bench, step, or wall).",
      "Walk feet back until body is in a diagonal straight line.",
      "Lower chest toward the surface.",
      "Push back to start.",
    ],
    formRules: [
      "Keep elbows at roughly 45° from torso.",
      "Body stays in a straight diagonal line throughout.",
    ],
    requiredLandmarks: ["left_shoulder","right_shoulder","left_elbow","right_elbow","left_hip","right_hip"],
  },
  {
    key: "wall_sit", name: "Wall Sit", icon: "🧱",
    demoAnimation: "images/exercises/wall-sit.webp",
    goals: ["strength"],
    category: "lower_body", repBased: false, cvSupported: true,
    targets: { seconds: 30, sets: 3, restSeconds: 60 },
    targetMuscles: ["Quadriceps", "Glutes", "Calves"],
    instructions: [
      "Stand with back flat against a wall.",
      "Slide down until thighs are parallel to the floor.",
      "Knees should be directly above ankles.",
      "Hold the position, breathing steadily.",
    ],
    formRules: [
      "Thighs must be parallel to the floor for full effect.",
      "Back stays flat against the wall throughout.",
    ],
    requiredLandmarks: ["left_hip","right_hip","left_knee","right_knee","left_ankle","right_ankle"],
  },
  {
    key: "pike_pushup", name: "Pike Push-up", icon: "🔺",
    demoAnimation: "images/exercises/Pike_Push-Up.webp",
    goals: ["strength"],
    category: "upper_body", repBased: true, cvSupported: true,
    targets: { reps: 8, sets: 3, restSeconds: 60 },
    targetMuscles: ["Shoulders", "Triceps", "Upper Chest"],
    instructions: [
      "Start in a downward-dog position with hips high.",
      "Bend elbows to lower the top of your head toward the floor.",
      "Push back up to start.",
    ],
    formRules: [
      "Keep hips elevated throughout — this targets shoulders, not chest.",
      "Elbows should track backward, not flare out.",
    ],
    requiredLandmarks: ["left_shoulder","right_shoulder","left_elbow","right_elbow","left_hip","right_hip"],
  },
  {
    key: "tricep_dip", name: "Triceps Dip", icon: "🪑",
    demoAnimation: "images/exercises/tricep-dips.gif",
    goals: ["strength"],
    category: "upper_body", repBased: true, cvSupported: true,
    targets: { reps: 10, sets: 3, restSeconds: 60 },
    targetMuscles: ["Triceps", "Shoulders", "Chest"],
    instructions: [
      "Sit on the edge of a chair, hands gripping the seat beside your hips.",
      "Slide your hips off the seat and lower yourself toward the floor.",
      "Bend elbows to 90°, then push back up.",
    ],
    formRules: [
      "Keep hips close to the chair — do not swing forward.",
      "Elbows point straight back, not out to the sides.",
    ],
    requiredLandmarks: ["left_shoulder","right_shoulder","left_elbow","right_elbow","left_wrist","right_wrist"],
  },

  // ═══════════════════════════════════════════════════════
  //  ENDURANCE
  // ═══════════════════════════════════════════════════════
  {
    key: "butt_kicks", name: "Butt Kicks", icon: "🦵",
    demoAnimation: "images/exercises/Butt-kick.webp",
    goals: ["endurance"],
    category: "cardio", repBased: true, cvSupported: true,
    targets: { reps: 20, sets: 3, restSeconds: 45 },
    targetMuscles: ["Hamstrings", "Glutes", "Cardiovascular"],
    instructions: [
      "Stand with feet hip-width apart.",
      "Run in place, kicking heels up toward your glutes.",
      "Pump arms in rhythm with your legs.",
      "Keep chest tall and core engaged.",
    ],
    formRules: [
      "Heels should touch (or nearly touch) your glutes on each rep.",
      "Stay on the balls of your feet — keep it light.",
    ],
    requiredLandmarks: ["left_hip","right_hip","left_knee","right_knee","left_ankle","right_ankle"],
  },
  {
    key: "skater_step", name: "Skater Step", icon: "🌊",
    demoAnimation: "images/exercises/skaterstep.gif",
    goals: ["endurance"],
    category: "cardio", repBased: true, cvSupported: true,
    targets: { reps: 16, sets: 3, restSeconds: 45 },
    targetMuscles: ["Glutes", "Abductors", "Quadriceps", "Cardiovascular"],
    instructions: [
      "Step wide to the right, landing on your right foot.",
      "Bring left foot behind to tap (no weight).",
      "Step wide to the left and repeat.",
      "Keep a slight bend in the knees throughout.",
    ],
    formRules: [
      "Land each side with a soft knee — don't lock out.",
      "Keep your core engaged as you reach side to side.",
    ],
    requiredLandmarks: ["left_hip","right_hip","left_knee","right_knee","left_ankle","right_ankle"],
  },

  // ═══════════════════════════════════════════════════════
  //  FLEXIBILITY & MOBILITY
  // ═══════════════════════════════════════════════════════
  {
    key: "cat_cow", name: "Cat-Cow", icon: "🐱",
    demoAnimation: "images/exercises/cat-cow.gif",
    goals: ["flexibility", "stress_relaxation"],
    category: "mobility", repBased: true, cvSupported: false,
    targets: { reps: 10, sets: 2, restSeconds: 20 },
    targetMuscles: ["Spine", "Core", "Hip Flexors"],
    instructions: [
      "Start on hands and knees in a tabletop position.",
      "Inhale, drop belly toward floor, lift chest and tailbone (Cow).",
      "Exhale, round spine toward ceiling, tuck chin and pelvis (Cat).",
      "Flow smoothly between the two positions.",
    ],
    formRules: [
      "Move slowly and with full breath control.",
      "Keep wrists directly below shoulders.",
    ],
    requiredLandmarks: [],
  },
  {
    key: "standing_side_bend", name: "Standing Side Bend", icon: "↔️",
    demoAnimation: "images/exercises/standing_side_bend.gif",
    goals: ["flexibility"],
    category: "mobility", repBased: true, cvSupported: false,
    targets: { reps: 8, sets: 2, restSeconds: 20 },
    targetMuscles: ["Obliques", "Lats", "Intercostals"],
    instructions: [
      "Stand with feet hip-width apart, one arm overhead.",
      "Lean smoothly to the opposite side, reaching the top arm over.",
      "Hold the stretch briefly, then return to center.",
      "Alternate sides.",
    ],
    formRules: [
      "Move in the same plane — do not lean forward or backward.",
      "Keep both feet firmly planted.",
    ],
    requiredLandmarks: [],
  },
  {
    key: "torso_rotation", name: "Torso Rotation", icon: "🔄",
    demoAnimation: "images/exercises/torso_rotation.gif",
    goals: ["flexibility", "stress_relaxation"],
    category: "mobility", repBased: true, cvSupported: false,
    targets: { reps: 10, sets: 2, restSeconds: 20 },
    targetMuscles: ["Obliques", "Thoracic Spine", "Core"],
    instructions: [
      "Sit or stand with spine tall, arms extended forward.",
      "Rotate your upper body to one side as far as comfortable.",
      "Return to center and rotate to the other side.",
    ],
    formRules: [
      "Hips stay square — only rotate the torso.",
      "Move slowly and with control.",
    ],
    requiredLandmarks: [],
  },
  {
    key: "shoulder_circles", name: "Shoulder Circles", icon: "⭕",
    demoAnimation: "images/exercises/shoulder circles.gif",
    goals: ["flexibility"],
    category: "mobility", repBased: true, cvSupported: false,
    targets: { reps: 10, sets: 2, restSeconds: 15 },
    targetMuscles: ["Shoulders", "Rotator Cuff", "Upper Back"],
    instructions: [
      "Stand or sit tall, arms relaxed at sides.",
      "Roll shoulders forward in large circles.",
      "Complete half the reps forward, then reverse direction.",
    ],
    formRules: ["Make the circles as large as comfortable.", "Keep neck relaxed throughout."],
    requiredLandmarks: [],
  },
  {
    key: "arm_circles", name: "Arm Circles", icon: "🔵",
    demoAnimation: "images/exercises/arm-circles.gif",
    goals: ["flexibility"],
    category: "mobility", repBased: true, cvSupported: false,
    targets: { reps: 10, sets: 2, restSeconds: 15 },
    targetMuscles: ["Shoulders", "Rotator Cuff"],
    instructions: [
      "Extend arms straight out to the sides.",
      "Make small circles, gradually increasing the size.",
      "Reverse direction after half the reps.",
    ],
    formRules: ["Keep arms at shoulder height throughout.", "Avoid shrugging the shoulders."],
    requiredLandmarks: [],
  },
  {
    key: "hip_circles", name: "Hip Circles", icon: "🔁",
    demoAnimation: "images/exercises/Hip-Circle.gif",
    goals: ["flexibility"],
    category: "mobility", repBased: true, cvSupported: false,
    targets: { reps: 10, sets: 2, restSeconds: 15 },
    targetMuscles: ["Hip Flexors", "Glutes", "Lower Back"],
    instructions: [
      "Stand with feet shoulder-width apart, hands on hips.",
      "Rotate hips in a large circle clockwise.",
      "Complete all reps, then reverse counter-clockwise.",
    ],
    formRules: ["Keep knees soft — do not lock them.", "Move from the hips, not the shoulders."],
    requiredLandmarks: [],
  },
  {
    key: "hamstring_stretch", name: "Hamstring Stretch", icon: "🦿",
    demoAnimation: "images/exercises/hamstring-strech.gif",
    goals: ["flexibility"],
    category: "mobility", repBased: false, cvSupported: false,
    targets: { seconds: 25, sets: 2, restSeconds: 15 },
    targetMuscles: ["Hamstrings", "Lower Back", "Calves"],
    instructions: [
      "Stand and step one foot slightly forward.",
      "Hinge forward at the hip, keeping back flat.",
      "Feel the stretch through the back of the forward leg.",
      "Hold, then switch legs.",
    ],
    formRules: ["Keep back flat — do not round the spine.", "Micro-bend the knee of the stretching leg."],
    requiredLandmarks: [],
  },
  {
    key: "quad_stretch", name: "Quad Stretch", icon: "🦵",
    demoAnimation: "images/exercises/quad-stretch.gif",
    goals: ["flexibility"],
    category: "mobility", repBased: false, cvSupported: false,
    targets: { seconds: 25, sets: 2, restSeconds: 15 },
    targetMuscles: ["Quadriceps", "Hip Flexors"],
    instructions: [
      "Stand on one foot, holding a wall for balance if needed.",
      "Bend the other knee and bring the heel toward your glutes.",
      "Hold your ankle or foot and feel the stretch through the front of the thigh.",
      "Switch legs.",
    ],
    formRules: ["Keep knees together.", "Stand tall — do not lean forward."],
    requiredLandmarks: [],
  },
  {
    key: "calf_stretch", name: "Calf Stretch", icon: "🦶",
    demoAnimation: "images/exercises/Calf-Stretch.gif",
    goals: ["flexibility"],
    category: "mobility", repBased: false, cvSupported: false,
    targets: { seconds: 25, sets: 2, restSeconds: 10 },
    targetMuscles: ["Calves", "Achilles Tendon"],
    instructions: [
      "Place hands on a wall for support.",
      "Step one foot back with heel firmly on the floor.",
      "Lean into the wall to feel the stretch in the back calf.",
      "Switch legs.",
    ],
    formRules: ["Back heel must stay flat on the floor.", "Keep the back leg straight."],
    requiredLandmarks: [],
  },
  {
    key: "childs_pose", name: "Child's Pose", icon: "🧘",
    demoAnimation: "images/exercises/child pose.gif",
    goals: ["flexibility", "stress_relaxation"],
    category: "mobility", repBased: false, cvSupported: false,
    targets: { seconds: 35, sets: 2, restSeconds: 10 },
    targetMuscles: ["Lower Back", "Hips", "Glutes", "Shoulders"],
    instructions: [
      "Kneel on the floor, then sink hips back toward heels.",
      "Stretch arms forward on the floor and lower your forehead down.",
      "Breathe deeply and let the lower back and hips relax.",
    ],
    formRules: ["Breathe slowly and deeply.", "Go to your comfortable range."],
    requiredLandmarks: [],
  },

  // ═══════════════════════════════════════════════════════
  //  FACE WORKOUT
  // ═══════════════════════════════════════════════════════
  {
    key: "eye_blink", name: "Eye Blink", icon: "👁️",
    demoAnimation: "images/exercises/face_blink.gif",
    goals: ["facial_yoga"],
    category: "face", repBased: true, cvSupported: true,
    targets: { reps: 10, sets: 3, restSeconds: 15 },
    targetMuscles: ["Orbicularis oculi"],
    instructions: [
      "Sit comfortably with your face relaxed.",
      "Close both eyes fully and deliberately.",
      "Open them completely — that is one rep.",
      "Blink slowly and evenly on both sides.",
    ],
    formRules: ["Both eyes must close together.", "Open eyes fully before the next rep."],
    requiredLandmarks: [],
  },
  {
    key: "smile", name: "Smile Exercise", icon: "😁",
    demoAnimation: "images/exercises/face_smile.gif",
    goals: ["facial_yoga"],
    category: "face", repBased: true, cvSupported: true,
    targets: { reps: 10, sets: 3, restSeconds: 15 },
    targetMuscles: ["Zygomaticus", "Risorius", "Orbicularis oris"],
    instructions: [
      "Start with a relaxed neutral face.",
      "Smile as widely as possible, lifting the corners of your mouth.",
      "Hold the smile briefly, then relax — that is one rep.",
      "Try to keep both sides of your smile even.",
    ],
    formRules: ["Smile symmetrically on both sides.", "Relax fully between reps."],
    requiredLandmarks: [],
  },
  {
    key: "mouth_open", name: "Mouth Open", icon: "😮",
    demoAnimation: "images/exercises/mouth_open_exercise.gif",
    goals: ["facial_yoga"],
    category: "face", repBased: true, cvSupported: true,
    targets: { reps: 10, sets: 3, restSeconds: 15 },
    targetMuscles: ["Masseter", "Pterygoids", "Jaw muscles"],
    instructions: [
      "Sit tall with shoulders relaxed.",
      "Open your mouth as wide as comfortable.",
      "Hold briefly at full open, then close slowly — that is one rep.",
      "Keep the movement slow and controlled.",
    ],
    formRules: ["Do not force the jaw open.", "Keep neck in a neutral position."],
    requiredLandmarks: [],
  },
  {
    key: "lip_pucker", name: "Lip Pucker", icon: "💋",
    demoAnimation: "images/exercises/lip_pucker_exercise.gif",
    goals: ["facial_yoga"],
    category: "face", repBased: true, cvSupported: true,
    targets: { reps: 10, sets: 3, restSeconds: 15 },
    targetMuscles: ["Orbicularis oris", "Lip muscles"],
    instructions: [
      "Relax your face completely.",
      "Pucker your lips tightly as if kissing.",
      "Hold for a moment, then relax — that is one rep.",
      "Keep the rest of your face relaxed throughout.",
    ],
    formRules: ["Keep the rest of the face relaxed.", "Pucker fully for a complete rep."],
    requiredLandmarks: [],
  },

  // ═══════════════════════════════════════════════════════
  //  STRESS & RELAXATION
  // ═══════════════════════════════════════════════════════
  {
    key: "deep_breathing", name: "Deep Breathing", icon: "🌬️",
    demoAnimation: "images/exercises/deep breath.gif",
    goals: ["stress_relaxation"],
    category: "relaxation", repBased: true, cvSupported: false,
    targets: { reps: 8, sets: 2, restSeconds: 10 },
    targetMuscles: ["Diaphragm", "Respiratory Muscles", "Nervous System"],
    instructions: [
      "Sit or lie comfortably with spine straight.",
      "Place one hand on chest, one on belly.",
      "Inhale slowly through the nose, filling the belly first.",
      "Exhale slowly through the mouth, emptying completely.",
    ],
    formRules: ["Belly should rise on the inhale — not the chest.", "Do not hold tension in the shoulders."],
    requiredLandmarks: [],
  },
  {
    key: "neck_stretch", name: "Neck Stretch", icon: "🤸",
    demoAnimation: "images/exercises/neck-stretch.jpg",
    goals: ["stress_relaxation"],
    category: "relaxation", repBased: false, cvSupported: false,
    targets: { seconds: 25, sets: 2, restSeconds: 10 },
    targetMuscles: ["Sternocleidomastoid", "Upper Trapezius"],
    instructions: [
      "Sit or stand tall.",
      "Gently tilt your right ear toward your right shoulder.",
      "Hold to feel the stretch on the left side of the neck.",
      "Return to center and repeat on the other side.",
    ],
    formRules: ["Keep both shoulders level and relaxed.", "Never yank or force the head sideways."],
    requiredLandmarks: [],
  },
  {
    key: "shoulder_relaxation", name: "Shoulder Relaxation", icon: "🧘",
    goals: ["stress_relaxation"],
    category: "relaxation", repBased: true, cvSupported: false,
    targets: { reps: 10, sets: 2, restSeconds: 10 },
    targetMuscles: ["Trapezius", "Deltoids", "Rotator Cuff"],
    instructions: [
      "Sit or stand tall.",
      "Shrug shoulders up toward ears, hold 2 seconds.",
      "Drop them completely with a slow exhale.",
      "Repeat, allowing more release with each rep.",
    ],
    formRules: ["Let the shoulders drop fully on each rep.", "Breathe slowly."],
    requiredLandmarks: [],
  },
  {
    key: "gentle_torso_rotation", name: "Gentle Torso Rotation", icon: "🌀",
    goals: ["stress_relaxation"],
    category: "relaxation", repBased: true, cvSupported: false,
    targets: { reps: 8, sets: 2, restSeconds: 10 },
    targetMuscles: ["Obliques", "Thoracic Spine", "Lower Back"],
    instructions: [
      "Sit on a chair with feet flat on the floor.",
      "Place hands on knees or cross arms over chest.",
      "Rotate the upper body slowly to the right, then to the left.",
    ],
    formRules: ["Rotate from the waist — keep hips stable.", "Move slowly and breathe with the movement."],
    requiredLandmarks: [],
  },
  {
    key: "seated_forward_stretch", name: "Seated Forward Stretch", icon: "🙇",
    goals: ["stress_relaxation"],
    category: "relaxation", repBased: false, cvSupported: false,
    targets: { seconds: 25, sets: 2, restSeconds: 10 },
    targetMuscles: ["Hamstrings", "Lower Back", "Spine"],
    instructions: [
      "Sit on the floor with legs extended straight.",
      "Inhale to lengthen the spine.",
      "Exhale and reach forward toward your feet.",
      "Hold and breathe, releasing further with each exhale.",
    ],
    formRules: ["Keep back as flat as possible — hinge from the hips.", "Do not bounce into the stretch."],
    requiredLandmarks: [],
  },
];

async function seed() {
  await mongoose.connect(process.env.MONGO_URI);
  console.log("Connected to MongoDB");

  let created = 0, updated = 0;

  for (const ex of EXERCISES) {
    const result = await Exercise.findOneAndUpdate(
      { key: ex.key },
      { $set: ex },
      { upsert: true, new: true, runValidators: true }
    );
    if (result.createdAt?.getTime() === result.updatedAt?.getTime()) {
      created++;
    } else {
      updated++;
    }
  }

  console.log(`Seed complete: ${created} created, ${updated} updated (${EXERCISES.length} total).`);
  await mongoose.disconnect();
}

seed().catch(err => {
  console.error("Seed failed:", err);
  process.exit(1);
});
