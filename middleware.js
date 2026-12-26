const Unit = require("./models/unit");

const PLAN_LIMITS = {
  starter: { cadets: 50, documents: 15, reports: 15, gallery: 25 },
  pro: { cadets: Infinity, documents: Infinity, reports: Infinity, gallery: Infinity },
  enterprise: { cadets: Infinity, documents: Infinity, reports: Infinity, gallery: Infinity },
};

function getPlanLimits(plan) {
  return PLAN_LIMITS[plan] || PLAN_LIMITS.starter;
}

function isAuthenticated(req, res, next) {
  if (req.isAuthenticated && req.isAuthenticated()) {
    return next();
  }
  return res.redirect("/login");
}

function isAdmin(req, res, next) {
  if (!req.user) {
    if (req.headers.accept && req.headers.accept.includes("application/json")) {
      return res.status(401).json({ success: false, message: "Authentication required" });
    }
    return res.redirect("/login");
  }
  return next();
}

async function resolveUnit(req, res, next) {
  try {
    const slug = (req.params.slug || "").toLowerCase().trim();
    const unit = await Unit.findOne({ slug });
    if (!unit) {
      return res.status(404).render("pages/notFound", {
        title: "Unit Not Found",
        message: `No NCC unit portal was found for "${slug}".`,
      });
    }
    req.unit = unit;
    res.locals.unit = unit;
    res.locals.unitBase = `/u/${unit.slug}`;
    res.locals.isUnitAdmin = Boolean(
      req.user &&
        (req.user.role === "super_admin" ||
          (req.user.unitId && String(req.user.unitId) === String(unit._id)))
    );
    return next();
  } catch (err) {
    return next(err);
  }
}

function requireUnitAdmin(req, res, next) {
  if (!req.user) {
    if (req.headers.accept && req.headers.accept.includes("application/json")) {
      return res.status(401).json({ success: false, message: "Authentication required" });
    }
    req.flash("message", "Please log in as an administrator.");
    return res.redirect("/login");
  }

  const allowed =
    req.user.role === "super_admin" ||
    (req.unit && req.user.unitId && String(req.user.unitId) === String(req.unit._id));

  if (!allowed) {
    if (req.headers.accept && req.headers.accept.includes("application/json")) {
      return res.status(403).json({ success: false, message: "Forbidden: wrong unit scope" });
    }
    return res.status(403).render("pages/notFound", {
      title: "Access Denied",
      message: "You do not have administrator permissions for this NCC unit.",
    });
  }

  return next();
}

module.exports = {
  isAuthenticated,
  isAdmin,
  resolveUnit,
  requireUnitAdmin,
  getPlanLimits,
};
