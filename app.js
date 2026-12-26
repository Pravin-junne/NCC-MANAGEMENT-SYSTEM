require("dotenv").config();
const express = require("express");
const expressLayouts = require("express-ejs-layouts");
const path = require("path");
const mongoose = require("mongoose");
const passport = require("passport");
const session = require("express-session");
const flash = require("connect-flash");
const methodOverride = require("method-override");

const MongooseSessionStore = require("./utils/sessionStore");
const { bootstrapDefaultUnit, DEFAULT_UNIT_SLUG } = require("./utils/bootstrap");
const { resolveUnit } = require("./middleware");

const saasRoutes = require("./routes/saas");
const unitPortalRoutes = require("./routes/unitPortal");
const cadetRoutes = require("./routes/cadet_CRUD");
const noticeRoutes = require("./routes/notice_CRUD");
const studyDocsRoutes = require("./routes/studyDocs_CRUD");
const eventRoutes = require("./routes/eventReport_CRUD");
const galleryRoutes = require("./routes/gallery_CRUD");

const app = express();

// View Engine
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));
app.use(expressLayouts);
app.set("layout", "./layouts/boilerplate");

// Core Middleware
app.use(methodOverride("_method"));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

// Session & Passport (persisted in MongoDB)
app.set("trust proxy", 1);
const sessionSecret = process.env.SESSION_SECRET || "ncc-dev-session-secret-change-in-prod";
if (!process.env.SESSION_SECRET && process.env.NODE_ENV === "production") {
  console.warn("⚠️ SESSION_SECRET is not set; using fallback secret.");
}

app.use(
  session({
    secret: sessionSecret,
    resave: false,
    saveUninitialized: false,
    store: new MongooseSessionStore({ ttlSeconds: 60 * 60 * 24 * 7 }),
    cookie: {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 1000 * 60 * 60 * 24 * 7,
    },
  })
);

app.use(passport.initialize());
app.use(passport.session());
require("./config/passport")(passport);
app.use(flash());

// Template Locals
app.use((req, res, next) => {
  res.locals.currUser = req.user || null;
  res.locals.currentPath = req.path;
  res.locals.unit = null;
  res.locals.unitBase = `/u/${DEFAULT_UNIT_SLUG}`;
  res.locals.isUnitAdmin = false;
  next();
});

// SaaS & Global Routes
app.use("/", saasRoutes);

// Multi-Unit Tenant Portal Routes (/u/:slug/...)
const unitRouter = express.Router({ mergeParams: true });
unitRouter.use(resolveUnit);
unitRouter.use("/", unitPortalRoutes);
unitRouter.use("/", cadetRoutes);
unitRouter.use("/notices", noticeRoutes);
unitRouter.use("/studyDocs", studyDocsRoutes);
unitRouter.use("/events", eventRoutes);
unitRouter.use("/gallery", galleryRoutes);
app.use("/u/:slug", unitRouter);

// 404 Handler
app.use((req, res) => {
  res.status(404).render("pages/notFound", {
    title: "Page Not Found",
    message: "The page you requested does not exist.",
  });
});

// Database Connection & Startup
const dburl = process.env.DB;
const PORT = process.env.PORT || 3000;

async function startServer() {
  try {
    await mongoose.connect(dburl);
    console.log("✅ Connected to DB");
    await bootstrapDefaultUnit();
    console.log("✅ Multi-unit SaaS bootstrap complete");

    app.listen(PORT, () => {
      console.log(`🚀 Server running on port ${PORT}`);
    });
  } catch (err) {
    console.error("❌ Error starting server:", err);
    process.exit(1);
  }
}

startServer();
