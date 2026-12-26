const express = require("express");
const router = express.Router({ mergeParams: true });
const Unit = require("../models/unit");
const Cadet = require("../models/cadet");
const Notice = require("../models/notice");
const StudyDocument = require("../models/studyDocument");
const EventReport = require("../models/eventsReport");
const Gallery = require("../models/gallery");
const { requireUnitAdmin, getPlanLimits } = require("../middleware");

// Unit Portal Home
router.get("/", async (req, res, next) => {
  try {
    const updatedUnit = await Unit.findByIdAndUpdate(
      req.unit._id,
      { $inc: { visitorCount: 1 } },
      { new: true }
    );
    res.locals.unit = updatedUnit;

    const [notices, cadetCount, docCount, reportCount, galleryCount] = await Promise.all([
      Notice.find({ unitId: req.unit._id })
        .sort({ isPinned: -1, eventDate: 1, createdAt: -1 })
        .limit(4)
        .lean(),
      Cadet.countDocuments({ unitId: req.unit._id }),
      StudyDocument.countDocuments({ unitId: req.unit._id }),
      EventReport.countDocuments({ unitId: req.unit._id }),
      Gallery.countDocuments({ unitId: req.unit._id }),
    ]);

    res.render("pages/home", {
      visitorCount: updatedUnit.visitorCount,
      notices,
      stats: { cadetCount, docCount, reportCount, galleryCount },
      message: req.flash("message"),
    });
  } catch (err) {
    next(err);
  }
});

// Unit Admin Dashboard
router.get("/admin", requireUnitAdmin, async (req, res, next) => {
  try {
    const [cadetCount, docCount, reportCount, galleryCount, noticeCount] = await Promise.all([
      Cadet.countDocuments({ unitId: req.unit._id }),
      StudyDocument.countDocuments({ unitId: req.unit._id }),
      EventReport.countDocuments({ unitId: req.unit._id }),
      Gallery.countDocuments({ unitId: req.unit._id }),
      Notice.countDocuments({ unitId: req.unit._id }),
    ]);

    res.render("pages/dashboard", {
      stats: { cadetCount, docCount, reportCount, galleryCount, noticeCount },
      limits: getPlanLimits(req.unit.plan),
      message: req.flash("message"),
    });
  } catch (err) {
    next(err);
  }
});

router.get("/admin/dashboard", requireUnitAdmin, (req, res) => {
  res.redirect(`/u/${req.unit.slug}/admin`);
});

// Unit Settings
router.get("/admin/settings", requireUnitAdmin, (req, res) => {
  res.render("pages/unitSettings", { message: req.flash("message") });
});

router.put("/admin/settings", requireUnitAdmin, async (req, res) => {
  try {
    const { name, collegeName, wing, motto, anoName, anoContact, anoBio, anoPhotoUrl, plan } = req.body;
    await Unit.findByIdAndUpdate(req.unit._id, {
      name: name || req.unit.name,
      collegeName: collegeName || req.unit.collegeName,
      wing: ["Naval", "Army", "Air"].includes(wing) ? wing : req.unit.wing,
      motto: motto || req.unit.motto,
      anoName: anoName || req.unit.anoName,
      anoContact: anoContact || "",
      anoBio: anoBio || "",
      anoPhotoUrl: anoPhotoUrl || req.unit.anoPhotoUrl,
      plan: ["starter", "pro", "enterprise"].includes(plan) ? plan : req.unit.plan,
    });
    req.flash("message", "Unit settings updated successfully.");
    res.redirect(`/u/${req.unit.slug}/admin/settings`);
  } catch (err) {
    console.error("Error updating unit settings:", err);
    req.flash("message", "Failed to update settings.");
    res.redirect(`/u/${req.unit.slug}/admin/settings`);
  }
});

module.exports = router;
