const express    = require("express");
const router     = express.Router();
const requireAuth = require("../middleware/auth");
const ctrl        = require("../controllers/workoutController");

router.post("/",       requireAuth, ctrl.createWorkoutSession);
router.get("/history", requireAuth, ctrl.getHistory);
router.get("/progress",requireAuth, ctrl.getProgress);

module.exports = router;
