/* eslint-disable @typescript-eslint/no-explicit-any */
import { deleteImgCloudinary } from "app/config/cloudinary.config";
import ApiError from "app/errors/ApiError";
import { QueryBuilder } from "app/shared/query/QueryBuilder";
import catchAsync from "app/utils/catchAsync";
import sendResponse from "app/utils/sendResponse";
import { NextFunction, Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import { JwtPayload } from "jsonwebtoken";
import { UserQueryConfig } from "./user.constant";
import { UpdateProfilePayload } from "./user.interface";
import { UserServices } from "./user.service";

const getMe = catchAsync(
  async (req: Request, res: Response, next: NextFunction) => {
    const decodedToken = req.user as JwtPayload;
    try {
      const user = await UserServices.getMe(decodedToken.userId);
      sendResponse(res, {
        success: true,
        statusCode: StatusCodes.OK,
        message: "Successfully retrieve user data",
        data: user,
      });
    } catch (err) {
      next(err);
    }
  }
);

/** Get all user by Admin and super admin */
const getUsers = catchAsync(
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const query = QueryBuilder.from(req.query, UserQueryConfig);
      const result = await UserServices.getUsers(query);
      sendResponse(res, {
        success: true,
        statusCode: StatusCodes.OK,
        message: "Successfully retrieve user data",
        data: result.data,
        meta: result.meta,
      });
    } catch (error) {
      next(error);
    }
  }
);

// Set password for social login

const setPassword = catchAsync(
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const decodedToken = req.user as JwtPayload;
      await UserServices.setPassword(decodedToken.userId, req.body);
      sendResponse(res, {
        success: true,
        statusCode: StatusCodes.OK,
        message:
          "Password set successfully. You can now login using email & password.",
        data: null,
      });
    } catch (error) {
      next(error);
    }
  }
);

const updateProfile = catchAsync(
  async (req: Request, res: Response, next: NextFunction) => {
    let uploadedImagePublicId: string | undefined = undefined;

    try {
      const decodedToken = req.user as JwtPayload;
      const payload: Partial<UpdateProfilePayload> = {};

      // Parse and add profile data
      if (req.body.profile) {
        payload.profile =
          typeof req.body.profile === "string"
            ? JSON.parse(req.body.profile)
            : req.body.profile;
      }

      // Parse and add address data
      if (req.body.address) {
        const addressData =
          typeof req.body.address === "string"
            ? JSON.parse(req.body.address)
            : req.body.address;

        payload.addresses = Array.isArray(addressData)
          ? addressData
          : [addressData];
      }

      // Handle avatar file upload
      if (req.file) {
        uploadedImagePublicId = req.file.filename;

        // Create profile object if it doesn't exist
        if (!payload.profile) {
          payload.profile = {};
        }

        // Add avatar URL to profile
        (payload.profile as any).avatar = req.file.path;
      }

      // Validate that we have at least some data to update
      if (!payload.profile && !payload.addresses) {
        throw new ApiError(
          StatusCodes.BAD_REQUEST,
          "No data provided for update"
        );
      }

      await UserServices.updateProfile(
        decodedToken.userId,
        payload as UpdateProfilePayload
      );

      sendResponse(res, {
        success: true,
        statusCode: StatusCodes.OK,
        message: "Profile successfully updated",
        data: null,
      });
    } catch (error) {
      // Clean up uploaded file if error occurs
      if (uploadedImagePublicId) {
        await deleteImgCloudinary(uploadedImagePublicId);
      }
      next(error);
    }
  }
);

const updateAddress = catchAsync(
  async (req: Request, res: Response, next: NextFunction) => {
    const userId = (req.user as JwtPayload).userId;
    const payload = req.body;

    try {
      await UserServices.updateAddress(userId, payload);
    } catch (error) {
      next(error);
    }
    sendResponse(res, {
      success: true,
      statusCode: StatusCodes.OK,
      message: "Address successfully updated",
      data: null,
    });
  }
);

const updateProfileImage = catchAsync(
  async (req: Request, res: Response, next: NextFunction) => {
    let uploadedImagePublicId: string | undefined = undefined;

    try {
      const userId = (req.user as JwtPayload).userId;
      // const img = req.file?.filename as string;
      if (req.file) {
        uploadedImagePublicId = req.file.path as string;
      }
      await UserServices.updateProfileImage(
        userId,
        uploadedImagePublicId as string
      );
      sendResponse(res, {
        success: true,
        statusCode: StatusCodes.OK,
        message: "Profile image successfully updated",
        data: null,
      });
    } catch (error) {
      if (uploadedImagePublicId) {
        await deleteImgCloudinary(uploadedImagePublicId);
      }
      next(error);
    }
  }
);

// User deleted by admin
const deleteUser = catchAsync(
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.body;
      await UserServices.deleteUser(id);
      sendResponse(res, {
        success: true,
        statusCode: StatusCodes.OK,
        message: "Request user deleted successfully",
        data: null,
      });
    } catch (error) {
      next(error);
    }
  }
);

//User verify
const sendVerificationOTP = catchAsync(async (req: Request, res: Response) => {
  const { userId, channel } = req.body;
  const result = await UserServices.sendVerificationOTP(userId, channel);
  sendResponse(res, {
    statusCode: StatusCodes.OK,
    success: true,
    message: result.message,
    data: {
      channel: result.channel,
    },
  });
});

const verifyUser = catchAsync(async (req: Request, res: Response) => {
  const { userId, channel, identifier, otp } = req.body;
  const result = await UserServices.verifyUserWithOTP(
    userId,
    channel,
    identifier,
    otp
  );

  sendResponse(res, {
    statusCode: StatusCodes.OK,
    success: true,
    message: result.message,
    data: {
      user: result.user,
    },
  });
});

// Admin verification without OTP
const verifyUserDirectly = catchAsync(async (req: Request, res: Response) => {
  const { userId } = req.body;
  const user = await UserServices.verifyUserDirectly(userId);
  sendResponse(res, {
    statusCode: StatusCodes.OK,
    success: true,
    message: "User verified successfully",
    data: {
      user,
    },
  });
});

export const UserControllers = {
  getMe,
  getUsers,
  setPassword,
  updateProfile,
  updateAddress,
  updateProfileImage,
  deleteUser,
  sendVerificationOTP,
  verifyUser,
  verifyUserDirectly,
};
