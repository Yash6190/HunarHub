
const multer = require("multer");
const { CloudinaryStorage } = require("multer-storage-cloudinary");
const cloudinary = require("cloudinary").v2;

// Cloudinary automatically reads CLOUDINARY_URL from .env
cloudinary.config();

const storage = new CloudinaryStorage({
  cloudinary,

  params: {
    folder: "hunarhub",

    allowed_formats: ["jpg", "jpeg", "png", "webp"],

    public_id: (req, file) => {
      const uniqueName =
        Date.now() +
        "-" +
        Math.round(Math.random() * 1e9);

      return uniqueName;
    },
  },
});

// Allow only JPG, PNG and WEBP images
const fileFilter = (req, file, cb) => {
  const allowedTypes = [
    "image/jpeg",
    "image/png",
    "image/webp",
  ];

  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error("Only JPG, PNG and WEBP images are allowed."));
  }
};

const upload = multer({
  storage,
  fileFilter,

  limits: {
    fileSize: 5 * 1024 * 1024,
  },
});

module.exports = upload;
