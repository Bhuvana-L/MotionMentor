const express = require("express");
const router = express.Router();
const requireAuth = require("../middleware/auth");
const visionController = require("../controllers/visionController");

router.post("/session/start", requireAuth, visionController.startSession);
router.post("/analyze-frame", requireAuth, visionController.analyzeFrame);
router.post("/session/end", requireAuth, visionController.endSession);

module.exports = router;
