const express = require("express");
const router = express.Router({ mergeParams: true });
const { cloudinary, galleryUpload } = require("../galleryCloudinary");
const Gallery = require("../models/gallery");
const { requireUnitAdmin, getPlanLimits } = require("../middleware");
const { deleteCloudinaryAsset } = require("../utils/cloudinaryHelper");

router.get("/", async (req, res, next) => {
  try {
    const images = await Gallery.find({ unitId: req.unit._id }).sort({ uploadedAt: -1 }).lean();
    res.render("pages/gallery", { images, message: req.flash("message") });
  } catch (error) {
    next(error);
  }
});

router.get("/upload", requireUnitAdmin, (req, res) => {
  res.render("pages/gallery_upload", { message: req.flash("message") });
});

router.post("/upload", requireUnitAdmin, galleryUpload.single("image"), async (req, res) => {
  try {
    const limits = getPlanLimits(req.unit.plan);
    const count = await Gallery.countDocuments({ unitId: req.unit._id });
    if (count >= limits.gallery) {
      req.flash("message", `Starter plan limit (${limits.gallery} gallery photos) reached.`);
      return res.redirect(`/u/${req.unit.slug}/gallery/upload`);
    }

    const { category, caption } = req.body;
    const file = req.file;
    if (!file) {
      req.flash("message", "Please select an image file.");
      return res.redirect(`/u/${req.unit.slug}/gallery/upload`);
    }

    const folder = `NCC_Units/${req.unit.slug}/Gallery`;
    cloudinary.uploader
      .upload_stream({ folder }, async (error, result) => {
        if (error) {
          console.error("Gallery upload error:", error);
          req.flash("message", "Cloudinary upload failed.");
          return res.redirect(`/u/${req.unit.slug}/gallery/upload`);
        }

        await Gallery.create({
          unitId: req.unit._id,
          category: category || "Cadet Vibes",
          caption: caption || "",
          imageUrl: result.secure_url,
        });

        req.flash("message", "Photo uploaded to gallery.");
        return res.redirect(`/u/${req.unit.slug}/gallery`);
      })
      .end(file.buffer);
  } catch (error) {
    console.error("Gallery error:", error);
    req.flash("message", "Server error uploading photo.");
    return res.redirect(`/u/${req.unit.slug}/gallery/upload`);
  }
});

router.delete("/:id", requireUnitAdmin, async (req, res) => {
  try {
    const image = await Gallery.findOne({ _id: req.params.id, unitId: req.unit._id });
    if (!image) {
      req.flash("message", "Photo not found.");
      return res.redirect(`/u/${req.unit.slug}/gallery`);
    }

    await deleteCloudinaryAsset(image.imageUrl, "image");
    await Gallery.deleteOne({ _id: image._id, unitId: req.unit._id });

    req.flash("message", "Photo deleted from gallery.");
    return res.redirect(`/u/${req.unit.slug}/gallery`);
  } catch (error) {
    console.error(error);
    req.flash("message", "Failed to delete photo.");
    return res.redirect(`/u/${req.unit.slug}/gallery`);
  }
});

module.exports = router;
