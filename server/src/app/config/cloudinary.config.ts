/* eslint-disable no-console */
import ApiError from "app/errors/ApiError";
import { v2 as cloudinary } from "cloudinary";
import { StatusCodes } from "http-status-codes";
import envVars from "./env";

cloudinary.config({
  cloud_name: envVars.CLOUDINARY_CLOUD_NAME,
  api_key: envVars.CLOUDINARY_API_KEY,
  api_secret: envVars.CLOUDINARY_API_SECRET,
});

export const deleteImgCloudinary = async (publicId: string): Promise<void> => {
  try {
    if (!publicId) return;

    const result = await cloudinary.uploader.destroy(publicId);

    if (result.result !== "ok" && result.result !== "not found") {
      throw new Error("Cloudinary deletion failed");
    }
  } catch (error) {
    console.log("Cloudinary delete error:", error);
    throw new ApiError(
      StatusCodes.INTERNAL_SERVER_ERROR,
      "Failed to delete image from Cloudinary"
    );
  }
};

export const cloudinaryUpload = cloudinary;
