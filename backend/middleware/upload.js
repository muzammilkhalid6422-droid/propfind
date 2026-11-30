const multer = require("multer");
const { imageExtensions } = require("../config/propertyImages");

const storage = multer.memoryStorage();

const fileFilter = (req, file, cb) => {
  if (Object.hasOwn(imageExtensions, file.mimetype)) cb(null, true);
  else cb(new Error("Only image files (jpg, jpeg, png, webp) are allowed"));
};

const upload = multer({ storage, fileFilter, limits: { fileSize: 5 * 1024 * 1024 } });

module.exports = upload;
