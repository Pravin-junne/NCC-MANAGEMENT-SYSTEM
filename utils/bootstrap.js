const fs = require("fs");
const path = require("path");
const Unit = require("../models/unit");
const Admin = require("../models/admin");
const Cadet = require("../models/cadet");
const StudyDocument = require("../models/studyDocument");
const EventReport = require("../models/eventsReport");
const Gallery = require("../models/gallery");

const DEFAULT_UNIT_SLUG = "bjs-div-x";

async function bootstrapDefaultUnit() {
  let initialVisitors = 0;
  try {
    const counterPath = path.join(__dirname, "..", "counter.json");
    if (fs.existsSync(counterPath)) {
      const parsed = JSON.parse(fs.readFileSync(counterPath, "utf8"));
      if (typeof parsed.count === "number") initialVisitors = parsed.count;
    }
  } catch {
    initialVisitors = 0;
  }

  let defaultUnit = await Unit.findOne({ slug: DEFAULT_UNIT_SLUG });
  if (!defaultUnit) {
    defaultUnit = await Unit.create({
      name: "3 MAH Naval Unit NCC Pune DIV-X",
      collegeName: "Bharatiya Jain Sanghatana's Arts, Science and Commerce College, Wagholi, Pune",
      slug: DEFAULT_UNIT_SLUG,
      wing: "Naval",
      motto: "Empowering cadets with seamless management, training resources, and alumni connection.",
      anoName: "Sub Lt. Dr. Shivaji M. Sonawane",
      anoContact: "9970592573",
      anoBio:
        "Serving as Associate NCC Officer with outstanding dedication and discipline, Dr. Shivaji M. Sonawane blends military training with academic mentorship—guiding cadets toward careers in the Indian Armed Forces and initiating Div-X to connect former and current cadets.",
      anoPhotoUrl: "https://res.cloudinary.com/djyljiabf/image/upload/v1749580458/ANO_a4ouwt.jpg",
      plan: "pro",
      visitorCount: initialVisitors,
    });
  }

  // Backfill any legacy records created before multi-unit SaaS scoping
  const filter = { $or: [{ unitId: { $exists: false } }, { unitId: null }] };
  await Promise.all([
    Admin.updateMany(filter, { $set: { unitId: defaultUnit._id } }),
    Cadet.updateMany(filter, { $set: { unitId: defaultUnit._id } }),
    StudyDocument.updateMany(filter, { $set: { unitId: defaultUnit._id } }),
    EventReport.updateMany(filter, { $set: { unitId: defaultUnit._id } }),
    Gallery.updateMany(filter, { $set: { unitId: defaultUnit._id } }),
  ]);

  // Drop legacy single-field unique email index on cadets so multiple units can operate independently
  try {
    await Cadet.collection.dropIndex("email_1");
  } catch {
    // Index already dropped or never existed
  }

  return defaultUnit;
}

module.exports = {
  DEFAULT_UNIT_SLUG,
  bootstrapDefaultUnit,
};
