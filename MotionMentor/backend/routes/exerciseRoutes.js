const express    = require("express");
const router     = express.Router();
const requireAuth = require("../middleware/auth");
const ctrl        = require("../controllers/exerciseController");

// All exercise routes require auth
router.use(requireAuth);

router.get("/",                    ctrl.listExercises);
router.get("/goals",               ctrl.listGoals);
router.get("/for-goal/:goal",      ctrl.exercisesForGoal);
router.get("/:key",                ctrl.getExercise);

module.exports = router;
