const express = require("express");
const passport = require("passport");
const router = express.Router();
const Unit = require("../models/unit");
const Admin = require("../models/admin");
const Cadet = require("../models/cadet");
const { DEFAULT_UNIT_SLUG } = require("../utils/bootstrap");

function sanitizeSlug(input) {
  return String(input || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

// SaaS Platform Landing Page
router.get("/", async (req, res, next) => {
  try {
    const units = await Unit.find({}).sort({ createdAt: 1 }).lean();
    const cadetCounts = await Cadet.aggregate([
      { $group: { _id: "$unitId", count: { $sum: 1 } } },
    ]);
    const countByUnit = new Map(
      cadetCounts.map((entry) => [String(entry._id), entry.count])
    );

    const enrichedUnits = units.map((u) => ({
      ...u,
      cadetCount: countByUnit.get(String(u._id)) || 0,
    }));

    res.render("pages/saasHome", {
      units: enrichedUnits,
      message: req.flash("message"),
    });
  } catch (err) {
    next(err);
  }
});

// Unit Self-Serve SaaS Onboarding
router.get("/register-unit", (req, res) => {
  const selectedPlan = ["starter", "pro", "enterprise"].includes(req.query.plan)
    ? req.query.plan
    : "pro";
  res.render("pages/registerUnit", { message: req.flash("message"), selectedPlan });
});

router.post("/register-unit", async (req, res) => {
  try {
    const {
      unitName,
      collegeName,
      slug: rawSlug,
      wing,
      anoName,
      anoContact,
      plan,
      adminName,
      email,
      password,
    } = req.body;

    const slug = sanitizeSlug(rawSlug || unitName);
    if (!unitName || !collegeName || !slug || !anoName || !adminName || !email || !password) {
      req.flash("message", "Please complete all required fields.");
      return res.redirect("/register-unit");
    }

    const existingSlug = await Unit.findOne({ slug });
    if (existingSlug) {
      req.flash("message", `Portal URL "/u/${slug}" is already taken. Choose another slug.`);
      return res.redirect("/register-unit");
    }

    const existingAdmin = await Admin.findOne({ email: email.toLowerCase().trim() });
    if (existingAdmin) {
      req.flash("message", "An admin account with this email already exists.");
      return res.redirect("/register-unit");
    }

    const newUnit = await Unit.create({
      name: unitName,
      collegeName,
      slug,
      wing: ["Naval", "Army", "Air"].includes(wing) ? wing : "Naval",
      anoName,
      anoContact: anoContact || "",
      plan: ["starter", "pro", "enterprise"].includes(plan) ? plan : "starter",
    });

    const newAdmin = new Admin({
      name: adminName,
      email,
      password,
      unitId: newUnit._id,
      role: "unit_admin",
    });
    await newAdmin.save();

    req.login(newAdmin, (err) => {
      if (err) {
        req.flash("message", "Unit created! Please log in.");
        return res.redirect("/login");
      }
      req.flash("message", `Welcome! Your NCC unit portal "${newUnit.name}" is live.`);
      return res.redirect(`/u/${newUnit.slug}/admin`);
    });
  } catch (err) {
    console.error("Unit onboarding error:", err);
    req.flash("message", "Could not register unit. Please check your details.");
    res.redirect("/register-unit");
  }
});

// Invite-key Admin Signup
router.get("/signup", async (req, res) => {
  const units = await Unit.find({}, "name slug").sort({ name: 1 }).lean();
  res.render("pages/signup", { message: req.flash("message"), units });
});

router.post("/signup", async (req, res) => {
  const { name, email, password, accessKey, unitSlug } = req.body;
  const ADMIN_ACCESS_KEY = process.env.ADMIN_ACCESS_KEY;

  if (!ADMIN_ACCESS_KEY || accessKey !== ADMIN_ACCESS_KEY) {
    req.flash("message", "Invalid access key. Signup not allowed.");
    return res.redirect("/signup");
  }

  try {
    const unit =
      (await Unit.findOne({ slug: unitSlug || DEFAULT_UNIT_SLUG })) ||
      (await Unit.findOne({}));
    const admin = new Admin({
      name,
      email,
      password,
      unitId: unit ? unit._id : undefined,
      role: "unit_admin",
    });
    await admin.save();
    req.flash("message", "Signup successful! Please log in.");
    return res.redirect("/login");
  } catch (error) {
    if (error.code === 11000) {
      req.flash("message", "Email already exists.");
      return res.redirect("/signup");
    }
    req.flash("message", "An error occurred during signup.");
    return res.redirect("/signup");
  }
});

// Login / Logout
router.get("/login", (req, res) => {
  res.render("pages/login", { message: req.flash("message") });
});

router.post(
  "/login",
  passport.authenticate("local", {
    failureRedirect: "/login",
    failureFlash: true,
  }),
  async (req, res) => {
    if (req.user?.unitId) {
      const unit = await Unit.findById(req.user.unitId).lean();
      if (unit) {
        return res.redirect(`/u/${unit.slug}/admin`);
      }
    }
    return res.redirect(`/u/${DEFAULT_UNIT_SLUG}`);
  }
);

router.get("/logout", (req, res) => {
  req.logout(() => {
    req.flash("message", "You have logged out.");
    res.redirect("/");
  });
});

router.get("/terms", (req, res) => {
  res.render("pages/terms");
});

// Legacy path redirects -> Default unit portal
router.get("/cadetListing", (req, res) => res.redirect(`/u/${DEFAULT_UNIT_SLUG}/cadetListing`));
router.get("/studyDocs/documents", (req, res) => res.redirect(`/u/${DEFAULT_UNIT_SLUG}/studyDocs`));
router.get("/event/eventReport", (req, res) => res.redirect(`/u/${DEFAULT_UNIT_SLUG}/events`));
router.get("/gallery", (req, res) => res.redirect(`/u/${DEFAULT_UNIT_SLUG}/gallery`));
router.get("/admin", async (req, res) => {
  if (req.user?.unitId) {
    const unit = await Unit.findById(req.user.unitId).lean();
    if (unit) return res.redirect(`/u/${unit.slug}/admin`);
  }
  return res.redirect(`/u/${DEFAULT_UNIT_SLUG}/admin`);
});

module.exports = router;
