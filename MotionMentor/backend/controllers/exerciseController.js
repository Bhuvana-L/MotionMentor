const Exercise = require("../models/Exercise");

/** GET /api/exercises?level=1&category=core */
exports.listExercises = async (req, res) => {
  try {
    const filter = {};
    if (req.query.level)    filter.level    = Number(req.query.level);
    if (req.query.category) filter.category = req.query.category;

    const exercises = await Exercise.find(filter).sort({ level: 1, name: 1 });
    res.json({ exercises });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Could not fetch exercises." });
  }
};

/** GET /api/exercises/:key */
exports.getExercise = async (req, res) => {
  try {
    const exercise = await Exercise.findOne({ key: req.params.key });
    if (!exercise) return res.status(404).json({ error: "Exercise not found." });
    res.json({ exercise });
  } catch (err) {
    res.status(500).json({ error: "Could not fetch exercise." });
  }
};

/** GET /api/exercises/levels  –  returns [1, 2, 3] with label + count */
exports.listLevels = async (req, res) => {
  try {
    const counts = await Exercise.aggregate([
      { $group: { _id: "$level", count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]);
    const labels = { 1: "Beginner", 2: "Intermediate", 3: "Advanced" };
    const levels = counts.map(c => ({
      level: c._id,
      label: labels[c._id] || `Level ${c._id}`,
      count: c.count,
    }));
    res.json({ levels });
  } catch (err) {
    res.status(500).json({ error: "Could not fetch levels." });
  }
};
