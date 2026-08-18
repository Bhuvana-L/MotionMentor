const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");

function signToken(user) {
  return jwt.sign(
    { id: user._id, email: user.email },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || "7d" }
  );
}

function publicUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    goal: user.goal,
    level: user.level,       // "beginner" | "intermediate" | "advanced"
    levelNum: user.levelNum, // 1 | 2 | 3  (virtual, computed below)
    stats: user.stats,
    voiceEnabled: user.voiceEnabled,
  };
}

const LEVEL_MAP = { beginner: 1, intermediate: 2, advanced: 3 };

function enrichUser(user) {
  const obj = publicUser(user);
  obj.levelNum = LEVEL_MAP[user.level] || 1;
  return obj;
}

exports.signup = async (req, res) => {
  try {
    const { name, email, password, confirm, goal } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ error: "Name, email and password are required." });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: "Password must be at least 6 characters." });
    }
    if (confirm && password !== confirm) {
      return res.status(400).json({ error: "Passwords do not match." });
    }

    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) {
      return res.status(409).json({ error: "An account with this email already exists." });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const user = await User.create({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      password: passwordHash,
      goal: goal || "general_fitness",
      level: "beginner",
    });

    const token = signToken(user);
    res.status(201).json({ token, user: enrichUser(user) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Something went wrong creating your account." });
  }
};

exports.signin = async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: "Email and password are required." });
    }

    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) return res.status(401).json({ error: "Invalid email or password." });

    const match = await bcrypt.compare(password, user.password);
    if (!match) return res.status(401).json({ error: "Invalid email or password." });

    const token = signToken(user);
    res.json({ token, user: enrichUser(user) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Something went wrong signing you in." });
  }
};

exports.me = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ error: "User not found." });
    res.json({ user: enrichUser(user) });
  } catch (err) {
    res.status(500).json({ error: "Could not fetch user." });
  }
};

exports.updatePreferences = async (req, res) => {
  try {
    const { goal, voiceEnabled } = req.body;
    const update = {};
    if (goal !== undefined) update.goal = goal;
    if (typeof voiceEnabled === "boolean") update.voiceEnabled = voiceEnabled;

    const user = await User.findByIdAndUpdate(req.user.id, update, { new: true });
    res.json({ user: enrichUser(user) });
  } catch (err) {
    res.status(500).json({ error: "Could not update preferences." });
  }
};

exports.confirmLevelProgression = async (req, res) => {
  try {
    const VALID = ["beginner", "intermediate", "advanced"];
    const { newLevel } = req.body;
    if (!VALID.includes(newLevel)) {
      return res.status(400).json({ error: "Invalid level." });
    }
    const user = await User.findByIdAndUpdate(
      req.user.id,
      { level: newLevel, "stats.levelPoints": 0 },
      { new: true }
    );
    res.json({ user: enrichUser(user) });
  } catch (err) {
    res.status(500).json({ error: "Could not update level." });
  }
};
