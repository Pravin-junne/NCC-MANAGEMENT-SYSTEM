const mongoose = require("mongoose");

const cadetSchema = new mongoose.Schema({
  unitId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Unit",
    required: true,
    index: true,
  },
  name: {
    type: String,
    required: true,
    trim: true,
  },
  education: {
    type: String,
    required: true,
    trim: true,
  },
  contact: {
    type: String,
    required: true,
    trim: true,
  },
  email: {
    type: String,
    required: true,
    lowercase: true,
    trim: true,
  },
  batch: {
    type: String,
    required: true,
    trim: true,
  },
  rank: {
    type: String,
    enum: ["Cadet", "LCPL", "CPL", "SGT", "CUO", "SUO", "Alumni"],
    default: "Cadet",
  },
  achievement: {
    type: String,
    default: "",
  },
  img: {
    type: String,
    required: true,
  },
  paradesAttended: {
    type: Number,
    default: 0,
    min: 0,
  },
  totalParades: {
    type: Number,
    default: 0,
    min: 0,
  },
  campsAttended: {
    type: [String],
    default: [],
  },
  certificateStatus: {
    type: String,
    enum: ["None", "A", "B", "C"],
    default: "None",
  },
});

cadetSchema.index({ unitId: 1, email: 1 }, { unique: true });

module.exports = mongoose.model("Cadet", cadetSchema);
