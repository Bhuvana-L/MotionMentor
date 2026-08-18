const express = require("express");
const router = express.Router();
const exerciseController = require("../controllers/exerciseController");
const requireAuth = require("../middleware/auth");

router.get("/", requireAuth, exerciseController.listExercises);
router.get("/levels", requireAuth, exerciseController.listLevels);
router.get("/:key", requireAuth, exerciseController.getExercise);

module.exports = router;
