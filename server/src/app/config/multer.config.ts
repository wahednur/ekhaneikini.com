import ApiError from "app/errors/ApiError";
import crypto from "crypto";
import { StatusCodes } from "http-status-codes";
import multer from "multer";
import { CloudinaryStorage } from "multer-storage-cloudinary";
import path from "path";
import { cloudinaryUpload } from "./cloudinary.config";

const storage = new CloudinaryStorage({
  cloudinary: cloudinaryUpload,
  params: async (req, file) => {
    const extension = path.extname(file.originalname).toLowerCase();

    const baseName = path
      .basename(file.originalname, extension)
      .toLowerCase()
      .replace(/\s+/g, "-")
      .replace(/[^a-z0-9-]/g, "");

    const uniqueId = crypto.randomUUID();

    return {
      folder: "uploads/images",
      resource_type: "image",
      public_id: `${baseName}-${uniqueId}`,
      format: extension.replace(".", ""),
    };
  },
});

const fileFilter: multer.Options["fileFilter"] = (req, file, cb) => {
  if (!file.mimetype.startsWith("image/")) {
    return cb(
      new ApiError(StatusCodes.BAD_REQUEST, "Only image files are allowed")
    );
  }
  cb(null, true);
};

export const multerUpload = multer({
  storage,
  limits: {
    fileSize: 2 * 1024 * 1024,
  },
  fileFilter,
});
