const express = require("express");
const multer = require("multer");
const router = express.Router({ mergeParams: true });
const Cadet = require("../models/cadet");
const { storage } = require("../cloudConfig");
const { requireUnitAdmin, getPlanLimits } = require("../middleware");
const { deleteCloudinaryAsset } = require("../utils/cloudinaryHelper");

const upload = multer({ storage });

// Public: Batch-separated Cadet Alumni Listing
router.get("/cadetListing", async (req, res, next) => {
  try {
    const cadet = await Cadet.find({ unitId: req.unit._id }).sort({ name: 1 }).lean();
    res.render("pages/cadetListing", { cadet, message: req.flash("message") });
  } catch (err) {
    next(err);
  }
});

// Public: Attendance & Camp Summary
router.get("/attendance", async (req, res, next) => {
  try {
    const cadets = await Cadet.find({ unitId: req.unit._id }).sort({ batch: 1, name: 1 }).lean();
    res.render("pages/attendance", { cadets, adminView: false, message: req.flash("message") });
  } catch (err) {
    next(err);
  }
});

// Admin: Add Cadet
router.get("/admin/add-cadet", requireUnitAdmin, (req, res) => {
  res.render("pages/addCadet", { message: req.flash("message") });
});

router.post("/admin/add-cadet", requireUnitAdmin, upload.single("img"), async (req, res) => {
  try {
    const limits = getPlanLimits(req.unit.plan);
    const currentCount = await Cadet.countDocuments({ unitId: req.unit._id });
    if (currentCount >= limits.cadets) {
      req.flash("message", `Starter plan limit (${limits.cadets} cadets) reached. Upgrade in Unit Settings.`);
      return res.redirect(`/u/${req.unit.slug}/admin/add-cadet`);
    }

    const {
      name,
      education,
      contact,
      email,
      batch,
      rank,
      achievement,
      certificateStatus,
      paradesAttended,
      totalParades,
      campsAttended,
    } = req.body;

    if (!name || !email || !req.file) {
      req.flash("message", "Name, email, and cadet portrait photo are required.");
      return res.redirect(`/u/${req.unit.slug}/admin/add-cadet`);
    }

    const campsList = String(campsAttended || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const newCadet = new Cadet({
      unitId: req.unit._id,
      name,
      education,
      contact,
      email,
      batch,
      rank: rank || "Cadet",
      achievement: achievement || "",
      certificateStatus: certificateStatus || "None",
      paradesAttended: Math.max(0, Number(paradesAttended) || 0),
      totalParades: Math.max(0, Number(totalParades) || 0),
      campsAttended: campsList,
      img: req.file.path,
    });

    await newCadet.save();
    req.flash("message", `Added cadet ${name}.`);
    return res.redirect(`/u/${req.unit.slug}/cadetListing`);
  } catch (error) {
    console.error("Error adding cadet:", error);
    const msg = error.code === 11000 ? "A cadet with this email already exists in this unit." : "Failed to add cadet.";
    req.flash("message", msg);
    return res.redirect(`/u/${req.unit.slug}/admin/add-cadet`);
  }
});

// Admin: Edit Cadet
router.get("/admin/edit-cadet/:id", requireUnitAdmin, async (req, res, next) => {
  try {
    const cadet = await Cadet.findOne({ _id: req.params.id, unitId: req.unit._id }).lean();
    if (!cadet) {
      return res.status(404).render("pages/notFound", {
        title: "Cadet Not Found",
        message: "That cadet record could not be found in this unit.",
      });
    }
    res.render("pages/editCadet", { cadet, message: req.flash("message") });
  } catch (err) {
    next(err);
  }
});

router.put("/admin/edit-cadet/:id", requireUnitAdmin, upload.single("img"), async (req, res) => {
  try {
    const cadet = await Cadet.findOne({ _id: req.params.id, unitId: req.unit._id });
    if (!cadet) {
      req.flash("message", "Cadet not found.");
      return res.redirect(`/u/${req.unit.slug}/cadetListing`);
    }

    const {
      name,
      education,
      contact,
      email,
      batch,
      rank,
      achievement,
      certificateStatus,
      paradesAttended,
      totalParades,
      campsAttended,
    } = req.body;

    cadet.name = name || cadet.name;
    cadet.education = education || cadet.education;
    cadet.contact = contact || cadet.contact;
    cadet.email = email || cadet.email;
    cadet.batch = batch || cadet.batch;
    cadet.rank = rank || cadet.rank;
    cadet.achievement = achievement || "";
    cadet.certificateStatus = certificateStatus || "None";
    cadet.paradesAttended = Math.max(0, Number(paradesAttended) || 0);
    cadet.totalParades = Math.max(0, Number(totalParades) || 0);
    cadet.campsAttended = String(campsAttended || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    if (req.file) {
      await deleteCloudinaryAsset(cadet.img, "image");
      cadet.img = req.file.path;
    }

    await cadet.save();
    req.flash("message", `Updated profile for ${cadet.name}.`);
    return res.redirect(`/u/${req.unit.slug}/cadetListing`);
  } catch (error) {
    console.error("Error updating cadet:", error);
    req.flash("message", "Could not update cadet profile.");
    return res.redirect(`/u/${req.unit.slug}/admin/edit-cadet/${req.params.id}`);
  }
});

// Admin: Delete Cadet
router.delete("/admin/delete-cadet/:id", requireUnitAdmin, async (req, res) => {
  try {
    const cadet = await Cadet.findOne({ _id: req.params.id, unitId: req.unit._id });
    if (!cadet) {
      return res.status(404).json({ success: false, message: "Cadet not found" });
    }

    await deleteCloudinaryAsset(cadet.img, "image");
    await Cadet.deleteOne({ _id: cadet._id, unitId: req.unit._id });

    return res.json({ success: true, message: "Cadet deleted successfully" });
  } catch (error) {
    console.error("Error deleting cadet:", error);
    return res.status(500).json({ success: false, message: "Server Error" });
  }
});

// Admin: Parade Attendance & Camp Tracker
router.get("/admin/attendance", requireUnitAdmin, async (req, res, next) => {
  try {
    const cadets = await Cadet.find({ unitId: req.unit._id }).sort({ batch: 1, name: 1 }).lean();
    res.render("pages/attendance", { cadets, adminView: true, message: req.flash("message") });
  } catch (err) {
    next(err);
  }
});

router.post("/admin/attendance/bulk", requireUnitAdmin, async (req, res) => {
  try {
    const rawIds = req.body.presentIds || [];
    const presentIds = Array.isArray(rawIds) ? rawIds : [rawIds];
    const targetBatch = req.body.batchScope || "All";

    const scopeQuery = { unitId: req.unit._id };
    if (targetBatch !== "All") {
      scopeQuery.batch = targetBatch;
    }

    await Cadet.updateMany(scopeQuery, { $inc: { totalParades: 1 } });
    if (presentIds.length > 0) {
      await Cadet.updateMany(
        { ...scopeQuery, _id: { $in: presentIds } },
        { $inc: { paradesAttended: 1 } }
      );
    }

    req.flash("message", `Recorded parade session (${presentIds.length} present).`);
    res.redirect(`/u/${req.unit.slug}/admin/attendance`);
  } catch (err) {
    console.error("Bulk attendance error:", err);
    req.flash("message", "Failed to record parade session.");
    res.redirect(`/u/${req.unit.slug}/admin/attendance`);
  }
});

router.put("/admin/attendance/:id", requireUnitAdmin, async (req, res) => {
  try {
    const { paradesAttended, totalParades, certificateStatus, campsAttended } = req.body;
    const campsList = String(campsAttended || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    await Cadet.findOneAndUpdate(
      { _id: req.params.id, unitId: req.unit._id },
      {
        paradesAttended: Math.max(0, Number(paradesAttended) || 0),
        totalParades: Math.max(0, Number(totalParades) || 0),
        certificateStatus: certificateStatus || "None",
        campsAttended: campsList,
      }
    );

    req.flash("message", "Updated attendance & camp record.");
    res.redirect(`/u/${req.unit.slug}/admin/attendance`);
  } catch (err) {
    console.error("Attendance update error:", err);
    req.flash("message", "Could not update attendance.");
    res.redirect(`/u/${req.unit.slug}/admin/attendance`);
  }
});

module.exports = router;
