const express = require("express");
const multer = require("multer");
const router = express.Router({ mergeParams: true });
const { storage } = require("../cloudConfig");
const { requireUnitAdmin, getPlanLimits } = require("../middleware");
const EventReport = require("../models/eventsReport");
const { deleteCloudinaryAsset } = require("../utils/cloudinaryHelper");

const upload = multer({ storage });

router.get("/", async (req, res, next) => {
  try {
    const eventReport = await EventReport.find({ unitId: req.unit._id })
      .sort({ eventDate: -1, uploadedAt: -1 })
      .lean();
    res.render("pages/eventsReport", { eventReport, message: req.flash("message") });
  } catch (error) {
    next(error);
  }
});

router.get("/upload", requireUnitAdmin, (req, res) => {
  res.render("pages/uploadEventDoc", { report: null, message: req.flash("message") });
});

router.post("/upload", requireUnitAdmin, upload.single("file"), async (req, res) => {
  try {
    const limits = getPlanLimits(req.unit.plan);
    const count = await EventReport.countDocuments({ unitId: req.unit._id });
    if (count >= limits.reports) {
      req.flash("message", `Starter plan limit (${limits.reports} event reports) reached.`);
      return res.redirect(`/u/${req.unit.slug}/events/upload`);
    }

    const { title, eventDate, summary } = req.body;
    if (!req.file || !title) {
      req.flash("message", "Title and report file are required.");
      return res.redirect(`/u/${req.unit.slug}/events/upload`);
    }

    await EventReport.create({
      unitId: req.unit._id,
      title,
      eventDate: eventDate ? new Date(eventDate) : undefined,
      summary: summary || "",
      fileUrl: req.file.path || req.file.secure_url,
      uploadedAt: new Date(),
    });

    req.flash("message", `Published report "${title}".`);
    return res.redirect(`/u/${req.unit.slug}/events`);
  } catch (error) {
    console.error("Error uploading event report:", error);
    req.flash("message", "Failed to upload event report.");
    return res.redirect(`/u/${req.unit.slug}/events/upload`);
  }
});

router.get("/edit/:id", requireUnitAdmin, async (req, res, next) => {
  try {
    const report = await EventReport.findOne({ _id: req.params.id, unitId: req.unit._id }).lean();
    if (!report) {
      return res.status(404).render("pages/notFound", {
        title: "Report Not Found",
        message: "Event report not found.",
      });
    }
    res.render("pages/uploadEventDoc", { report, message: req.flash("message") });
  } catch (err) {
    next(err);
  }
});

router.put("/edit/:id", requireUnitAdmin, upload.single("file"), async (req, res) => {
  try {
    const report = await EventReport.findOne({ _id: req.params.id, unitId: req.unit._id });
    if (!report) {
      req.flash("message", "Event report not found.");
      return res.redirect(`/u/${req.unit.slug}/events`);
    }

    report.title = req.body.title || report.title;
    report.eventDate = req.body.eventDate ? new Date(req.body.eventDate) : report.eventDate;
    report.summary = req.body.summary || "";
    if (req.file) {
      await deleteCloudinaryAsset(report.fileUrl, "raw");
      report.fileUrl = req.file.path || req.file.secure_url;
    }

    await report.save();
    req.flash("message", `Updated report "${report.title}".`);
    return res.redirect(`/u/${req.unit.slug}/events`);
  } catch (error) {
    console.error("Error updating report:", error);
    req.flash("message", "Could not update event report.");
    return res.redirect(`/u/${req.unit.slug}/events`);
  }
});

router.delete("/:id", requireUnitAdmin, async (req, res) => {
  try {
    const doc = await EventReport.findOne({ _id: req.params.id, unitId: req.unit._id });
    if (!doc) {
      req.flash("message", "Event report not found.");
      return res.redirect(`/u/${req.unit.slug}/events`);
    }

    await deleteCloudinaryAsset(doc.fileUrl, "raw");
    await EventReport.deleteOne({ _id: doc._id, unitId: req.unit._id });

    req.flash("message", "Event report deleted.");
    return res.redirect(`/u/${req.unit.slug}/events`);
  } catch (error) {
    console.error("Error deleting document:", error);
    req.flash("message", "Failed to delete event report.");
    return res.redirect(`/u/${req.unit.slug}/events`);
  }
});

module.exports = router;
