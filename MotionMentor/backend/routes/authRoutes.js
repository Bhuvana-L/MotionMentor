const express = require("express");
const router = express.Router();
const requireAuth = require("../middleware/auth");
const authController = require("../controllers/authController");

router.post("/signup", authController.signup);
router.post("/signin", authController.signin);
router.get("/me", requireAuth, authController.me);
router.put("/preferences", requireAuth, authController.updatePreferences);
router.post("/progress-level", requireAuth, authController.confirmLevelProgression);

module.exports = router;
