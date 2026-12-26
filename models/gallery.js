const mongoose = require("mongoose");

const GallerySchema = new mongoose.Schema({
  unitId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Unit",
    required: true,
    index: true,
  },
  category: {
    type: String,
    required: true,
  },
  caption: {
    type: String,
    default: "",
    trim: true,
  },
  imageUrl: {
    type: String,
    required: true,
  },
  uploadedAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model("Gallery", GallerySchema);
