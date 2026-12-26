const path = require("path");
const cloudinary = require("cloudinary").v2;
const { CloudinaryStorage } = require("multer-storage-cloudinary");

cloudinary.config({
  cloud_name: process.env.CLOUD_NAME,
  api_key: process.env.CLOUD_API_KEY,
  api_secret: process.env.CLOUD_API_SECRET,
});

const RAW_MIME_TYPES = new Set([
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "text/plain",
]);

const storage = new CloudinaryStorage({
  cloudinary,
  params: async (req, file) => {
    const unitSlug = req.unit?.slug || "shared";
    const isRawDoc = RAW_MIME_TYPES.has(file.mimetype);

    if (isRawDoc) {
      const ext = path.extname(file.originalname || "").replace(".", "").toLowerCase() || "pdf";
      return {
        folder: `NCC_Units/${unitSlug}/Documents`,
        resource_type: "raw",
        format: ext,
      };
    }

    return {
      folder: `NCC_Units/${unitSlug}/Photos`,
      resource_type: "image",
      format: file.mimetype.split("/")[1] || "jpg",
    };
  },
});

module.exports = {
  cloudinary,
  storage,
};
