const { cloudinary } = require("../cloudConfig");

function extractPublicId(fileUrl) {
  if (!fileUrl) return null;
  const match = fileUrl.match(/\/upload\/(?:v\d+\/)?(.+)$/);
  if (!match) return null;
  const withoutQuery = match[1].split("?")[0];
  // For raw resources Cloudinary keeps extension in public_id; for images strip extension
  return withoutQuery;
}

async function deleteCloudinaryAsset(fileUrl, resourceType = "image") {
  const extracted = extractPublicId(fileUrl);
  if (!extracted) return;
  const publicId = resourceType === "raw" ? extracted : extracted.replace(/\.[^/.]+$/, "");
  try {
    await cloudinary.uploader.destroy(publicId, { resource_type: resourceType });
  } catch (err) {
    console.warn("Cloudinary delete warning:", err.message);
  }
}

module.exports = {
  deleteCloudinaryAsset,
};
