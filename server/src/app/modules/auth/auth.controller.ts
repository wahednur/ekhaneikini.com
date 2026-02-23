/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable @typescript-eslint/no-explicit-any */
import envVars from "app/config/env";
import ApiError from "app/errors/ApiError";
import catchAsync from "app/utils/catchAsync";
import { setCookie } from "app/utils/jwt/setCookie";
import { generateUserTokens } from "app/utils/jwt/userToken";
import { sanitizeUser } from "app/utils/sanitizeUser";
import sendResponse from "app/utils/sendResponse";
import { NextFunction, Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import jwt, { JwtPayload } from "jsonwebtoken";
import passport from "passport";
import { AuthServices } from "./auth.service";

const createUser = catchAsync(
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = await AuthServices.createUser(req.body);

      sendResponse(res, {
        statusCode: StatusCodes.CREATED,
        success: true,
        message: `Welcome, Your account has been created successfully.`,
        data: user,
      });
    } catch (err) {
      next(err);
    }
  }
);

// User Login
// User Login
const userLogin = catchAsync(
  async (req: Request, res: Response, next: NextFunction) => {
    passport.authenticate("local", async (err: any, user: any, info: any) => {
      // 1️⃣ System / Unexpected Error
      if (err) {
        return next(
          new ApiError(
            StatusCodes.INTERNAL_SERVER_ERROR,
            "Authentication failed. Please try again later."
          )
        );
      }

      // 2️⃣ Authentication Failed
      if (!user) {
        return next(
          new ApiError(
            StatusCodes.UNAUTHORIZED,
            info?.message || "Invalid email or password"
          )
        );
      }

      // 3️⃣ Generate Token
      const userToken = await generateUserTokens(user);

      // 4️⃣ Set Cookie
      setCookie(res, userToken);

      // 5️⃣ Sanitize User Object
      const result = sanitizeUser(user);

      // 6️⃣ Send Response
      sendResponse(res, {
        statusCode: StatusCodes.OK,
        success: true,
        message: "Login successful",
        data: {
          accessToken: userToken.accessToken,
          refreshToken: userToken.refreshToken,
          user: result,
        },
      });
    })(req, res, next);
  }
);

// Google callback controller
const googleCallbackController = catchAsync(
  async (req: Request, res: Response, next: NextFunction) => {
    let redirectTo = req.query.state ? (req.query.state as string) : "";
    if (redirectTo.startsWith("/")) {
      redirectTo = redirectTo.slice(1);
    }
    const user = req.user;
    if (!user) {
      throw new ApiError(StatusCodes.NOT_FOUND, "User not found");
    }
    const tokenInfo = generateUserTokens(user);
    setCookie(res, tokenInfo);
    res.redirect(`${envVars.FRONTEND_URL}/${redirectTo}`);
  }
);

// Forgot password
const forgotPassword = catchAsync(
  async (req: Request, res: Response, next: NextFunction) => {
    const { email } = req.body;
    try {
      await AuthServices.forgotPassword(email);
      sendResponse(res, {
        statusCode: StatusCodes.OK,
        success: true,
        message: "Forgot password email send successfully",
        data: null,
      });
    } catch (error) {
      next(error);
    }
  }
);

const resetPassword = catchAsync(
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = req.query.id as string;
      const token = req.query.token as string;
      const { newPassword } = req.body;
      const decodedToken = jwt.verify(token, envVars.JWT_SECRET) as JwtPayload;
      await AuthServices.resetPassword(id, decodedToken, newPassword);

      sendResponse(res, {
        statusCode: StatusCodes.OK,
        success: true,
        message: "Password reset successfully",
        data: null,
      });
    } catch (error) {
      next(error);
    }
  }
);

export const AuthControllers = {
  createUser,
  userLogin,
  googleCallbackController,
  forgotPassword,
  resetPassword,
};
