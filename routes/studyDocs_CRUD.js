const express = require("express");
const multer = require("multer");
const router = express.Router({ mergeParams: true });
const { storage } = require("../cloudConfig");
const { requireUnitAdmin, getPlanLimits } = require("../middleware");
const StudyDocument = require("../models/studyDocument");
const { deleteCloudinaryAsset } = require("../utils/cloudinaryHelper");

const upload = multer({ storage });

router.get("/", async (req, res, next) => {
  try {
    const documents = await StudyDocument.find({ unitId: req.unit._id })
      .sort({ uploadedAt: -1 })
      .lean();
    res.render("pages/documents", { documents, message: req.flash("message") });
  } catch (error) {
    next(error);
  }
});

router.get("/upload", requireUnitAdmin, (req, res) => {
  res.render("pages/uploadDocument", { doc: null, message: req.flash("message") });
});

router.post("/upload", requireUnitAdmin, upload.single("file"), async (req, res) => {
  try {
    const limits = getPlanLimits(req.unit.plan);
    const count = await StudyDocument.countDocuments({ unitId: req.unit._id });
    if (count >= limits.documents) {
      req.flash("message", `Starter plan limit (${limits.documents} study documents) reached.`);
      return res.redirect(`/u/${req.unit.slug}/studyDocs/upload`);
    }

    const { title, category, description } = req.body;
    if (!req.file || !title) {
      req.flash("message", "Title and document file are required.");
      return res.redirect(`/u/${req.unit.slug}/studyDocs/upload`);
    }

    await StudyDocument.create({
      unitId: req.unit._id,
      title,
      category: category || "General",
      description: description || "",
      fileUrl: req.file.path || req.file.secure_url,
      uploadedAt: new Date(),
    });

    req.flash("message", `Uploaded "${title}".`);
    return res.redirect(`/u/${req.unit.slug}/studyDocs`);
  } catch (error) {
    console.error("Error uploading document:", error);
    req.flash("message", "Failed to upload study document.");
    return res.redirect(`/u/${req.unit.slug}/studyDocs/upload`);
  }
});

router.get("/edit/:id", requireUnitAdmin, async (req, res, next) => {
  try {
    const doc = await StudyDocument.findOne({ _id: req.params.id, unitId: req.unit._id }).lean();
    if (!doc) {
      return res.status(404).render("pages/notFound", {
        title: "Document Not Found",
        message: "Study document not found.",
      });
    }
    res.render("pages/uploadDocument", { doc, message: req.flash("message") });
  } catch (err) {
    next(err);
  }
});

router.put("/edit/:id", requireUnitAdmin, upload.single("file"), async (req, res) => {
  try {
    const doc = await StudyDocument.findOne({ _id: req.params.id, unitId: req.unit._id });
    if (!doc) {
      req.flash("message", "Document not found.");
      return res.redirect(`/u/${req.unit.slug}/studyDocs`);
    }

    doc.title = req.body.title || doc.title;
    doc.category = req.body.category || doc.category;
    doc.description = req.body.description || "";
    if (req.file) {
      await deleteCloudinaryAsset(doc.fileUrl, "raw");
      doc.fileUrl = req.file.path || req.file.secure_url;
    }

    await doc.save();
    req.flash("message", `Updated "${doc.title}".`);
    return res.redirect(`/u/${req.unit.slug}/studyDocs`);
  } catch (error) {
    console.error("Error editing document:", error);
    req.flash("message", "Could not update study document.");
    return res.redirect(`/u/${req.unit.slug}/studyDocs`);
  }
});

router.delete("/:id", requireUnitAdmin, async (req, res) => {
  try {
    const doc = await StudyDocument.findOne({ _id: req.params.id, unitId: req.unit._id });
    if (!doc) {
      req.flash("message", "Document not found.");
      return res.redirect(`/u/${req.unit.slug}/studyDocs`);
    }

    await deleteCloudinaryAsset(doc.fileUrl, "raw");
    await StudyDocument.deleteOne({ _id: doc._id, unitId: req.unit._id });

    req.flash("message", "Study document deleted.");
    return res.redirect(`/u/${req.unit.slug}/studyDocs`);
  } catch (error) {
    console.error("Error deleting document:", error);
    req.flash("message", "Failed to delete document.");
    return res.redirect(`/u/${req.unit.slug}/studyDocs`);
  }
});

module.exports = router;
