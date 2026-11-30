const { randomUUID } = require("node:crypto");
const { mkdir, unlink, writeFile } = require("node:fs/promises");
const path = require("node:path");
const { cloudinary, uploadManyToCloudinary } = require("./cloudinary");

const uploadDirectory = path.join(__dirname, "..", "uploads");
const uploadUrl = "/api/uploads";
const imageExtensions = {
  "image/jpeg": ".jpg",
  "image/jpg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
};
const { cloud_name, api_key, api_secret } = cloudinary.config();
const cloudinaryConfigured = Boolean(cloud_name && api_key && api_secret);
const useLocalImages = !cloudinaryConfigured && process.env.NODE_ENV !== "production";

const removeLocalPropertyImages = async (urls) => {
  if (!useLocalImages) return;
  await Promise.all(urls.map(async (url) => {
    try {
      await unlink(path.join(uploadDirectory, path.basename(url)));
    } catch (error) {
      if (error.code !== "ENOENT") console.error("Could not remove local property image:", error.message);
    }
  }));
};

const savePropertyImages = async (files = []) => {
  if (files.length === 0) return [];
  if (cloudinaryConfigured) return uploadManyToCloudinary(files);
  if (!useLocalImages) {
    const error = new Error("Property image uploads require Cloudinary configuration");
    error.status = 503;
    throw error;
  }

  const filenames = files.map(({ mimetype }) => randomUUID() + imageExtensions[mimetype]);
  const urls = filenames.map((filename) => `${uploadUrl}/${filename}`);
  await mkdir(uploadDirectory, { recursive: true });
  const results = await Promise.allSettled(files.map(({ buffer }, index) =>
    writeFile(path.join(uploadDirectory, filenames[index]), buffer, { flag: "wx" })
  ));
  const failedWrite = results.find(({ status }) => status === "rejected");
  if (failedWrite) {
    await removeLocalPropertyImages(urls.filter((_, index) => results[index].reason?.code !== "EEXIST"));
    throw failedWrite.reason;
  }
  return urls;
};

module.exports = { imageExtensions, uploadDirectory, uploadUrl, savePropertyImages, removeLocalPropertyImages };
