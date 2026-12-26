const mongoose = require("mongoose");

const studyDocumentSchema = new mongoose.Schema({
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
  category: {
    type: String,
    enum: [
      "Common Subjects",
      "Naval Specialized",
      "Army Specialized",
      "Air Specialized",
      "B-Cert Prep",
      "C-Cert Prep",
      "General",
    ],
    default: "General",
  },
  description: {
    type: String,
    default: "",
    trim: true,
  },
  fileUrl: {
    type: String,
    required: true,
  },
  uploadedAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model("studyDocument", studyDocumentSchema);
