/**
 * seedExercises.js
 * Populates the exercises collection.
 * Run with:  node seed/seedExercises.js
 *
 * Level 1 = Beginner (5 exercises)
 * Level 2 = Intermediate (5 exercises)
 * Level 3 = Advanced (5 exercises)
 *
 * Exercise metadata draws on public exercise resources:
 *   - ExerciseDB / Wger open exercise database (names, muscles, instructions)
 *   - RepDB / exercise-dataset (github.com/sergei-argutin/exercise-dataset)
 *     for rep/set targets and movement descriptions
 */
require("dotenv").config({ path: require("path").join(__dirname, "../.env") });
const mongoose = require("mongoose");
const Exercise = require("../models/Exercise");

const EXERCISES = [
  // ─────────────── LEVEL 1 — BEGINNER ────────────────────────────
  {
    key: "squat",
    name: "Squat",
    level: 1,
    category: "lower_body",
    icon: "🦵",
    demoAnimation: "squat",
    repBased: true,
    defaultTargets: { reps: 10, sets: 3, restSeconds: 60 },
    targetMuscles: ["Quadriceps", "Glutes", "Hamstrings", "Core"],
    instructions: [
      "Stand with feet shoulder-width apart, toes slightly out.",
      "Keep your chest up and back straight throughout.",
      "Bend your knees and push your hips back as if sitting into a chair.",
      "Lower until thighs are parallel to the floor (or as low as comfortable).",
      "Drive through your heels to return to standing.",
    ],
    formRules: [
      "Knees track over toes — do not let them cave inward.",
      "Keep your back straight — avoid excessive forward lean.",
      "Reach at least parallel depth for a full rep.",
      "Move at a controlled pace, 2 seconds down, 1 second up.",
    ],
    requiredLandmarks: ["left_hip","right_hip","left_knee","right_knee","left_ankle","right_ankle"],
  },
  {
    key: "pushup",
    name: "Push-up",
    level: 1,
    category: "upper_body",
    icon: "💪",
    demoAnimation: "pushup",
    repBased: true,
    defaultTargets: { reps: 10, sets: 3, restSeconds: 60 },
    targetMuscles: ["Chest", "Triceps", "Shoulders", "Core"],
    instructions: [
      "Start in a high plank — hands slightly wider than shoulders.",
      "Keep your body in a straight line from head to heels.",
      "Lower your chest toward the floor by bending your elbows.",
      "Push back up to the starting position.",
    ],
    formRules: [
      "Body must stay in a straight line — no sagging hips or raised hips.",
      "Chest should come close to the floor on each rep.",
      "Elbows flare no more than 45° from your torso.",
    ],
    requiredLandmarks: ["left_shoulder","right_shoulder","left_elbow","right_elbow","left_wrist","right_wrist","left_hip","right_hip"],
  },
  {
    key: "plank",
    name: "Plank",
    level: 1,
    category: "core",
    icon: "🧘",
    demoAnimation: "plank",
    repBased: false,
    defaultTargets: { seconds: 30, sets: 3, restSeconds: 60 },
    targetMuscles: ["Core", "Shoulders", "Glutes"],
    instructions: [
      "Place forearms on the floor, elbows under shoulders.",
      "Extend legs behind you — body in a straight line.",
      "Engage your core and glutes throughout.",
      "Hold the position for the target duration.",
    ],
    formRules: [
      "Hips must be level with shoulders — not sagging or raised.",
      "Look at the floor to keep neck neutral.",
      "Breathe steadily throughout.",
    ],
    requiredLandmarks: ["left_shoulder","right_shoulder","left_hip","right_hip","left_ankle","right_ankle"],
  },
  {
    key: "glute_bridge",
    name: "Glute Bridge",
    level: 1,
    category: "lower_body",
    icon: "🍑",
    demoAnimation: "glute_bridge",
    repBased: true,
    defaultTargets: { reps: 12, sets: 3, restSeconds: 45 },
    targetMuscles: ["Glutes", "Hamstrings", "Core"],
    instructions: [
      "Lie on your back with knees bent, feet flat on floor hip-width apart.",
      "Press through your heels to lift your hips toward the ceiling.",
      "Squeeze your glutes at the top — hips, knees, and shoulders in a straight line.",
      "Lower your hips back to the floor with control.",
    ],
    formRules: [
      "Hips should reach full extension at the top.",
      "Keep core engaged — avoid arching the lower back excessively.",
      "Movement should be symmetrical — both hips rise and lower evenly.",
    ],
    requiredLandmarks: ["left_shoulder","right_shoulder","left_hip","right_hip","left_knee","right_knee"],
  },
  {
    key: "calf_raise",
    name: "Calf Raise",
    level: 1,
    category: "lower_body",
    icon: "🦶",
    demoAnimation: "calf_raise",
    repBased: true,
    defaultTargets: { reps: 15, sets: 3, restSeconds: 45 },
    targetMuscles: ["Calves", "Soleus"],
    instructions: [
      "Stand tall with feet hip-width apart.",
      "Rise up onto the balls of your feet as high as possible.",
      "Pause at the top for 1 second.",
      "Lower heels back to the floor with control.",
    ],
    formRules: [
      "Rise as high as possible on each rep.",
      "Lower heels fully to the floor between reps.",
      "Keep body upright — do not lean forward.",
    ],
    requiredLandmarks: ["left_hip","right_hip","left_ankle","right_ankle"],
  },

  // ─────────────── LEVEL 2 — INTERMEDIATE ────────────────────────
  {
    key: "lunge",
    name: "Lunge",
    level: 2,
    category: "lower_body",
    icon: "🏃",
    demoAnimation: "lunge",
    repBased: true,
    defaultTargets: { reps: 10, sets: 3, restSeconds: 60 },
    targetMuscles: ["Quadriceps", "Glutes", "Hamstrings", "Balance"],
    instructions: [
      "Stand tall with feet together.",
      "Step forward with one foot and lower your back knee toward the floor.",
      "Front thigh should be parallel to the floor, front knee over ankle.",
      "Push through the front heel to return to standing.",
      "Alternate legs each rep.",
    ],
    formRules: [
      "Front knee must stay over the ankle, not past the toes.",
      "Back knee descends toward but does not touch the floor.",
      "Torso stays upright — do not lean forward excessively.",
      "Movement must be balanced — both sides equal depth.",
    ],
    requiredLandmarks: ["left_hip","right_hip","left_knee","right_knee","left_ankle","right_ankle"],
  },
  {
    key: "bicep_curl",
    name: "Bicep Curl",
    level: 2,
    category: "upper_body",
    icon: "💪",
    demoAnimation: "bicep_curl",
    repBased: true,
    defaultTargets: { reps: 12, sets: 3, restSeconds: 60 },
    targetMuscles: ["Biceps", "Forearms"],
    instructions: [
      "Stand with feet hip-width apart, arms at your sides.",
      "Curl both forearms up toward your shoulders.",
      "Keep elbows pinned at your sides throughout.",
      "Lower with control back to the starting position.",
    ],
    formRules: [
      "Elbows must stay at the sides — no swinging forward.",
      "Full range: arms extend almost completely at bottom, curl fully at top.",
      "Both arms should move symmetrically.",
      "Control the movement — avoid using momentum.",
    ],
    requiredLandmarks: ["left_shoulder","right_shoulder","left_elbow","right_elbow","left_wrist","right_wrist"],
  },
  {
    key: "shoulder_press",
    name: "Shoulder Press",
    level: 2,
    category: "upper_body",
    icon: "🙌",
    demoAnimation: "shoulder_press",
    repBased: true,
    defaultTargets: { reps: 10, sets: 3, restSeconds: 60 },
    targetMuscles: ["Shoulders", "Triceps", "Upper Back"],
    instructions: [
      "Stand or sit with elbows bent at 90°, hands at shoulder height.",
      "Press both hands straight overhead until arms are nearly fully extended.",
      "Lower with control back to shoulder height.",
    ],
    formRules: [
      "Extend arms fully at the top — do not stop halfway.",
      "Both arms press and lower symmetrically.",
      "Keep core braced — avoid arching the lower back.",
    ],
    requiredLandmarks: ["left_shoulder","right_shoulder","left_elbow","right_elbow","left_wrist","right_wrist"],
  },
  {
    key: "jumping_jack",
    name: "Jumping Jack",
    level: 2,
    category: "cardio",
    icon: "⭐",
    demoAnimation: "jumping_jack",
    repBased: true,
    defaultTargets: { reps: 20, sets: 3, restSeconds: 45 },
    targetMuscles: ["Full Body", "Cardiovascular"],
    instructions: [
      "Start standing with feet together and arms at your sides.",
      "Jump feet out to shoulder-width while raising both arms overhead.",
      "Jump feet back together while lowering arms.",
      "Maintain a steady rhythm.",
    ],
    formRules: [
      "Arms should reach fully overhead on each rep.",
      "Feet spread to shoulder-width — not just a small hop.",
      "Land softly with knees slightly bent.",
      "Movement should be symmetric on both sides.",
    ],
    requiredLandmarks: ["left_shoulder","right_shoulder","left_wrist","right_wrist","left_ankle","right_ankle"],
  },
  {
    key: "wall_sit",
    name: "Wall Sit",
    level: 2,
    category: "lower_body",
    icon: "🧱",
    demoAnimation: "wall_sit",
    repBased: false,
    defaultTargets: { seconds: 30, sets: 3, restSeconds: 60 },
    targetMuscles: ["Quadriceps", "Glutes", "Core"],
    instructions: [
      "Stand with your back flat against a wall.",
      "Slide down until your thighs are parallel to the floor.",
      "Keep your knees at 90° directly over your ankles.",
      "Hold the position for the target duration.",
    ],
    formRules: [
      "Thighs must be at or near parallel to the floor.",
      "Back stays flat against the wall throughout.",
      "Knees remain over ankles, not drifting forward.",
    ],
    requiredLandmarks: ["left_hip","right_hip","left_knee","right_knee","left_ankle","right_ankle"],
  },

  // ─────────────── LEVEL 3 — ADVANCED ────────────────────────────
  {
    key: "burpee",
    name: "Burpee",
    level: 3,
    category: "full_body",
    icon: "🔥",
    demoAnimation: "burpee",
    repBased: true,
    defaultTargets: { reps: 10, sets: 3, restSeconds: 90 },
    targetMuscles: ["Full Body", "Cardiovascular", "Core"],
    instructions: [
      "Start standing. Squat down and place hands on the floor.",
      "Jump or step feet back into a high plank position.",
      "Perform a push-up.",
      "Jump or step feet forward to a squat position.",
      "Jump explosively upward with arms overhead.",
    ],
    formRules: [
      "Full push-up depth required on each rep.",
      "Body must form a straight line in the plank phase.",
      "Jump at the top — arms reach overhead.",
    ],
    requiredLandmarks: ["left_shoulder","right_shoulder","left_elbow","right_elbow","left_hip","right_hip","left_knee","right_knee"],
  },
  {
    key: "high_knees",
    name: "High Knees",
    level: 3,
    category: "hiit",
    icon: "🏃",
    demoAnimation: "high_knees",
    repBased: true,
    defaultTargets: { reps: 20, sets: 3, restSeconds: 45 },
    targetMuscles: ["Hip Flexors", "Quads", "Core", "Cardiovascular"],
    instructions: [
      "Stand with feet hip-width apart.",
      "Drive one knee up toward your chest while the opposite arm swings forward.",
      "Quickly alternate legs in a running motion.",
      "Maintain an upright torso throughout.",
    ],
    formRules: [
      "Knees must rise above hip level on each step.",
      "Maintain an upright posture — do not lean back.",
      "Alternate sides quickly and rhythmically.",
    ],
    requiredLandmarks: ["left_hip","right_hip","left_knee","right_knee"],
  },
  {
    key: "mountain_climber",
    name: "Mountain Climber",
    level: 3,
    category: "hiit",
    icon: "⛰️",
    demoAnimation: "mountain_climber",
    repBased: true,
    defaultTargets: { reps: 20, sets: 3, restSeconds: 60 },
    targetMuscles: ["Core", "Shoulders", "Hip Flexors", "Cardiovascular"],
    instructions: [
      "Start in a high plank position — hands under shoulders, body straight.",
      "Drive one knee toward your chest.",
      "Quickly return it and drive the other knee forward.",
      "Alternate legs rapidly while keeping hips level.",
    ],
    formRules: [
      "Hips must stay level — do not raise them during the movement.",
      "Body stays in a straight plank line — no sagging.",
      "Drive each knee fully toward the chest.",
    ],
    requiredLandmarks: ["left_shoulder","right_shoulder","left_hip","right_hip","left_knee","right_knee"],
  },
  {
    key: "sit_up",
    name: "Sit-up",
    level: 3,
    category: "core",
    icon: "🔄",
    demoAnimation: "sit_up",
    repBased: true,
    defaultTargets: { reps: 15, sets: 3, restSeconds: 45 },
    targetMuscles: ["Rectus Abdominis", "Hip Flexors"],
    instructions: [
      "Lie on your back with knees bent and feet flat on the floor.",
      "Place hands lightly behind your head or cross arms over chest.",
      "Engage your core and curl your torso up toward your knees.",
      "Lower back down with control.",
    ],
    formRules: [
      "Do not pull on the neck with your hands.",
      "Come all the way up to achieve full range of motion.",
      "Lower slowly — avoid dropping back down.",
    ],
    requiredLandmarks: ["left_shoulder","right_shoulder","left_hip","right_hip"],
  },
  {
    key: "crunch",
    name: "Crunch",
    level: 3,
    category: "core",
    icon: "💥",
    demoAnimation: "crunch",
    repBased: true,
    defaultTargets: { reps: 15, sets: 3, restSeconds: 45 },
    targetMuscles: ["Rectus Abdominis", "Obliques"],
    instructions: [
      "Lie on your back, knees bent, feet flat on the floor.",
      "Place fingertips lightly behind your ears.",
      "Lift your shoulder blades off the floor by contracting your abs.",
      "Lower back down slowly and repeat.",
    ],
    formRules: [
      "Only lift the shoulder blades — lower back stays on the floor.",
      "Do not yank the neck forward.",
      "Focus on contracting the abs, not just lifting with momentum.",
    ],
    requiredLandmarks: ["left_shoulder","right_shoulder","left_hip","right_hip"],
  },
];

async function seed() {
  const uri = process.env.MONGO_URI;
  if (!uri) {
    console.error("MONGO_URI not set. Create backend/.env first.");
    process.exit(1);
  }

  await mongoose.connect(uri);
  console.log("Connected to MongoDB.");

  let upserted = 0;
  let errors = 0;
  for (const ex of EXERCISES) {
    try {
      await Exercise.findOneAndUpdate(
        { key: ex.key },
        ex,
        { upsert: true, new: true, runValidators: true }
      );
      console.log(`  ✓  ${ex.key}  (Level ${ex.level})`);
      upserted++;
    } catch (err) {
      console.error(`  ✗  ${ex.key}: ${err.message}`);
      errors++;
    }
  }

  console.log(`\nDone. ${upserted} upserted, ${errors} errors.`);
  await mongoose.disconnect();
}

seed().catch(err => {
  console.error(err);
  process.exit(1);
});
