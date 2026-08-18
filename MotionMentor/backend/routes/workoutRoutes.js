const express = require("express");
const router = express.Router();
const requireAuth = require("../middleware/auth");
const workoutController = require("../controllers/workoutController");

router.post("/", requireAuth, workoutController.createWorkoutSession);
router.get("/history", requireAuth, workoutController.getHistory);
router.get("/progress", requireAuth, workoutController.getProgress);

module.exports = router;
