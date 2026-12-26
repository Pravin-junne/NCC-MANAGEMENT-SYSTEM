const express = require("express");
const router = express.Router({ mergeParams: true });
const Notice = require("../models/notice");
const { requireUnitAdmin } = require("../middleware");

// Public Notice Board
router.get("/", async (req, res, next) => {
  try {
    const notices = await Notice.find({ unitId: req.unit._id })
      .sort({ isPinned: -1, eventDate: 1, createdAt: -1 })
      .lean();
    res.render("pages/notices", { notices, message: req.flash("message") });
  } catch (err) {
    next(err);
  }
});

// Admin: Create Notice
router.get("/new", requireUnitAdmin, (req, res) => {
  res.render("pages/noticeForm", { notice: null, message: req.flash("message") });
});

router.post("/", requireUnitAdmin, async (req, res) => {
  try {
    const { title, content, category, eventDate, location, isPinned } = req.body;
    if (!title || !content) {
      req.flash("message", "Title and content are required.");
      return res.redirect(`/u/${req.unit.slug}/notices/new`);
    }

    await Notice.create({
      unitId: req.unit._id,
      title,
      content,
      category: category || "Announcement",
      eventDate: eventDate ? new Date(eventDate) : undefined,
      location: location || "",
      isPinned: Boolean(isPinned),
    });

    req.flash("message", "Notice published.");
    return res.redirect(`/u/${req.unit.slug}/notices`);
  } catch (err) {
    console.error("Create notice error:", err);
    req.flash("message", "Could not publish notice.");
    return res.redirect(`/u/${req.unit.slug}/notices/new`);
  }
});

// Admin: Edit Notice
router.get("/edit/:id", requireUnitAdmin, async (req, res, next) => {
  try {
    const notice = await Notice.findOne({ _id: req.params.id, unitId: req.unit._id }).lean();
    if (!notice) {
      return res.status(404).render("pages/notFound", {
        title: "Notice Not Found",
        message: "Notice not found in this unit.",
      });
    }
    res.render("pages/noticeForm", { notice, message: req.flash("message") });
  } catch (err) {
    next(err);
  }
});

router.put("/:id", requireUnitAdmin, async (req, res) => {
  try {
    const { title, content, category, eventDate, location, isPinned } = req.body;
    await Notice.findOneAndUpdate(
      { _id: req.params.id, unitId: req.unit._id },
      {
        title,
        content,
        category: category || "Announcement",
        eventDate: eventDate ? new Date(eventDate) : null,
        location: location || "",
        isPinned: Boolean(isPinned),
      }
    );
    req.flash("message", "Notice updated.");
    res.redirect(`/u/${req.unit.slug}/notices`);
  } catch (err) {
    console.error("Update notice error:", err);
    req.flash("message", "Could not update notice.");
    res.redirect(`/u/${req.unit.slug}/notices`);
  }
});

// Admin: Delete Notice
router.delete("/:id", requireUnitAdmin, async (req, res) => {
  try {
    await Notice.findOneAndDelete({ _id: req.params.id, unitId: req.unit._id });
    req.flash("message", "Notice deleted.");
    res.redirect(`/u/${req.unit.slug}/notices`);
  } catch (err) {
    console.error("Delete notice error:", err);
    req.flash("message", "Could not delete notice.");
    res.redirect(`/u/${req.unit.slug}/notices`);
  }
});

module.exports = router;
