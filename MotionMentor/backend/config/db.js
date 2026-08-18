const mongoose = require("mongoose");

async function connectDB() {
  const uri = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/motionmentor";
  try {
    await mongoose.connect(uri);
    console.log(`[MotionMentor] MongoDB connected: ${uri}`);
  } catch (err) {
    console.error("[MotionMentor] MongoDB connection error:", err.message);
    console.error("The API will keep running, but requests needing the database will fail until MongoDB is reachable.");
  }
}

module.exports = connectDB;
