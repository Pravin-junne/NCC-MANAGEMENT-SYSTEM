const mongoose = require("mongoose");

const noticeSchema = new mongoose.Schema({
  unitId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Unit",
    required: true,
    index: true,
  },
  title: {
    type: String,
    required: true,
    trim: true,
  },
  content: {
    type: String,
    required: true,
    trim: true,
  },
  category: {
    type: String,
    enum: ["Parade", "Camp", "Exam", "Announcement"],
    default: "Announcement",
  },
  eventDate: {
    type: Date,
  },
  location: {
    type: String,
    default: "",
    trim: true,
  },
  isPinned: {
    type: Boolean,
    default: false,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model("Notice", noticeSchema);
