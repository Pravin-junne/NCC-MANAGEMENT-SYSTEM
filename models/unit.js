const mongoose = require("mongoose");

const unitSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
  },
  collegeName: {
    type: String,
    required: true,
    trim: true,
  },
  slug: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
  },
  wing: {
    type: String,
    enum: ["Naval", "Army", "Air"],
    default: "Naval",
  },
  motto: {
    type: String,
    default: "Unity and Discipline — Empowering cadets with seamless management and resources.",
  },
  anoName: {
    type: String,
    required: true,
    trim: true,
  },
  anoContact: {
    type: String,
    default: "",
  },
  anoBio: {
    type: String,
    default: "",
  },
  anoPhotoUrl: {
    type: String,
    default: "https://res.cloudinary.com/djyljiabf/image/upload/v1749580458/ANO_a4ouwt.jpg",
  },
  plan: {
    type: String,
    enum: ["starter", "pro", "enterprise"],
    default: "pro",
  },
  visitorCount: {
    type: Number,
    default: 0,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model("Unit", unitSchema);
