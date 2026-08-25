const bcrypt = require("bcryptjs");
const jwt    = require("jsonwebtoken");
const User   = require("../models/User");

function signToken(user) {
  return jwt.sign(
    { id: user._id, email: user.email },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || "7d" }
  );
}

/** Shape of the user object sent to the frontend. */
function publicUser(user) {
  return {
    id:           user._id,
    name:         user.name,
    email:        user.email,
    goal:         user.goal,
    goalProgress: user.goalProgress || [],
    stats:        user.stats,
    voiceEnabled: user.voiceEnabled,
  };
}

// ─── signup ───────────────────────────────────────────────────────────────────
exports.signup = async (req, res) => {
  try {
    const { name, email, password, confirm, goal } = req.body;

    if (!name || !email || !password)
      return res.status(400).json({ error: "Name, email and password are required." });
    if (password.length < 6)
      return res.status(400).json({ error: "Password must be at least 6 characters." });
    if (confirm && password !== confirm)
      return res.status(400).json({ error: "Passwords do not match." });

    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing)
      return res.status(409).json({ error: "An account with this email already exists." });

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({
      name:  name.trim(),
      email: email.toLowerCase().trim(),
      password: passwordHash,
      goal:  goal || "general_fitness",
    });

    const token = signToken(user);
    res.status(201).json({ token, user: publicUser(user) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Something went wrong creating your account." });
  }
};

// ─── signin ───────────────────────────────────────────────────────────────────
exports.signin = async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password)
      return res.status(400).json({ error: "Email and password are required." });

    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) return res.status(401).json({ error: "Invalid email or password." });

    const match = await bcrypt.compare(password, user.password);
    if (!match) return res.status(401).json({ error: "Invalid email or password." });

    const token = signToken(user);
    res.json({ token, user: publicUser(user) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Something went wrong signing you in." });
  }
};

// ─── me ───────────────────────────────────────────────────────────────────────
exports.me = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ error: "User not found." });
    res.json({ user: publicUser(user) });
  } catch (err) {
    res.status(500).json({ error: "Could not fetch user." });
  }
};

// ─── updatePreferences ────────────────────────────────────────────────────────
exports.updatePreferences = async (req, res) => {
  try {
    const { goal, voiceEnabled } = req.body;
    const update = {};
    if (goal !== undefined)                update.goal         = goal;
    if (typeof voiceEnabled === "boolean") update.voiceEnabled = voiceEnabled;

    const user = await User.findByIdAndUpdate(req.user.id, update, { new: true });
    if (!user) return res.status(404).json({ error: "User not found." });
    res.json({ user: publicUser(user) });
  } catch (err) {
    res.status(500).json({ error: "Could not update preferences." });
  }
};
