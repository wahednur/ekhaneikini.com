/* eslint-disable @typescript-eslint/no-explicit-any */

import envVars from "app/config/env";
import { redisClient } from "app/config/redis.config";
import ApiError from "app/errors/ApiError";
import { generateOTP } from "app/utils/generateOTP";
import { sendEmail } from "app/utils/sendEmail";
import { sendSMS } from "app/utils/sendSMS";
import { StatusCodes } from "http-status-codes";

export enum OtpChannel {
  EMAIL = "EMAIL",
  PHONE = "PHONE",
}

export enum OtpType {
  VERIFICATION = "VERIFICATION",
  FORGOT_PASSWORD = "FORGOT_PASSWORD",
  LOGIN = "LOGIN",
  TWO_FACTOR = "TWO_FACTOR",
}

interface SendOtpOptions {
  channel: OtpChannel;
  identifier: string; // email or phone
  otpType: OtpType;
  userId?: string;
  userData?: any;
}

interface VerifyOtpOptions {
  channel: OtpChannel;
  identifier: string;
  otp: string;
  otpType: OtpType;
}

class OtpService {
  private getRedisKey(
    channel: OtpChannel,
    identifier: string,
    otpType: OtpType
  ): string {
    return `otp:${channel.toLowerCase()}:${identifier}:${otpType.toLowerCase()}`;
  }

  private getMetadataKey(
    channel: OtpChannel,
    identifier: string,
    otpType: OtpType
  ): string {
    return `otp:metadata:${channel.toLowerCase()}:${identifier}:${otpType.toLowerCase()}`;
  }

  async sendOtp(options: SendOtpOptions) {
    const { channel, identifier, otpType, userId, userData } = options;

    // Generate OTP
    const otp = generateOTP();
    const redisKey = this.getRedisKey(channel, identifier, otpType);
    const metadataKey = this.getMetadataKey(channel, identifier, otpType);

    // Store OTP in Redis
    await redisClient.set(redisKey, otp, {
      expiration: {
        type: "EX",
        value: Number(envVars.OTP_EXPIRATION) * 60,
      },
    });

    // Store metadata
    const metadata = {
      identifier,
      channel,
      otpType,
      userId,
      userData,
      createdAt: new Date().toISOString(),
    };

    await redisClient.set(metadataKey, JSON.stringify(metadata), {
      expiration: {
        type: "EX",
        value: Number(envVars.OTP_EXPIRATION) * 60,
      },
    });

    // Send OTP based on channel
    if (channel === OtpChannel.EMAIL) {
      await sendEmail({
        to: identifier,
        subject: "Your OTP Code",
        templateName: "otp",
        templateData: {
          displayName: userData?.displayName || "User",
          otp,
          purpose: otpType.toLowerCase().replace("_", " "),
        },
      });
    } else if (channel === OtpChannel.PHONE) {
      await sendSMS({
        to: identifier,
        message: `Your OTP code is: ${otp}. Valid for ${envVars.OTP_EXPIRATION} minutes.`,
      });
    }

    return {
      success: true,
      channel,
      otpType,
      message: `OTP sent successfully to your ${channel.toLowerCase()}`,
    };
  }

  async verifyOtp(options: VerifyOtpOptions) {
    const { channel, identifier, otp, otpType } = options;

    const redisKey = this.getRedisKey(channel, identifier, otpType);
    const metadataKey = this.getMetadataKey(channel, identifier, otpType);

    // Get OTP from Redis
    const savedOtp = await redisClient.get(redisKey);
    if (!savedOtp) {
      throw new ApiError(
        StatusCodes.UNAUTHORIZED,
        "OTP has expired or is invalid"
      );
    }

    // Verify OTP
    if (savedOtp !== otp) {
      throw new ApiError(StatusCodes.UNAUTHORIZED, "Invalid OTP");
    }

    // Get metadata
    const metadataString = await redisClient.get(metadataKey);
    if (!metadataString) {
      throw new ApiError(StatusCodes.UNAUTHORIZED, "OTP session expired");
    }

    const metadata = JSON.parse(metadataString);

    // Clear OTP from Redis
    await redisClient.del(redisKey);
    await redisClient.del(metadataKey);

    return {
      success: true,
      metadata,
      message: "OTP verified successfully",
    };
  }

  async validateVerificationOTP(
    userId: string,
    channel: OtpChannel,
    identifier: string,
    otp: string
  ) {
    const result = await this.verifyOtp({
      channel,
      identifier,
      otp,
      otpType: OtpType.VERIFICATION,
    });

    // Verify that this OTP belongs to the requested user
    if (result.metadata.userId !== userId) {
      throw new ApiError(
        StatusCodes.UNAUTHORIZED,
        "OTP does not belong to this user"
      );
    }

    return result;
  }
}

export const otpService = new OtpService();

// import envVars from "app/config/env";
// import { redisClient } from "app/config/redis.config";
// import ApiError from "app/errors/ApiError";
// import { prisma } from "app/lib/prisma";
// import { generateOTP } from "app/utils/generateOTP";
// import { sendEmail } from "app/utils/sendEmail";
// import { StatusCodes } from "http-status-codes";
// import { SendOTPPayload } from "./otp.interface";

// const sendOTP = async (payload: SendOTPPayload) => {
//   const { channel, email, phone } = payload;
//   const otp = generateOTP();

//   if (channel === "EMAIL" && !email) {
//     throw new ApiError(
//       StatusCodes.BAD_REQUEST,
//       "Email is required for email OTP"
//     );
//   }
// if(channel==="PHONE" && !phone){
//   throw new ApiError(StatusCodes.BAD_REQUEST, "Phone is required for phone OTP")
// }

//   const redisKey = `otp:${email}`;
//   const user = await prisma.user.findUnique({
//     where: {
//       email,
//     },
//     include: {
//       profile: true,
//     },
//   });
//   if (!user) {
//     throw new ApiError(StatusCodes.NOT_FOUND, "User not found");
//   }

//   await redisClient.set(redisKey, otp, {
//     expiration: {
//       type: "EX",
//       value: Number(envVars.OTP_EXPIRATION) * 60,
//     },
//   });
//   if (user.isVerified) {
//     throw new ApiError(StatusCodes.BAD_REQUEST, "You are already verified");
//   }
//   await sendEmail({
//     to: email,
//     subject: "Your OTP Code",
//     templateName: "otp",
//     templateData: {
//       displayName: user?.profile?.displayName,
//       otp: otp,
//     },
//   });
// };

// // Verify OTP
// const verifyOTP = async (email: string, otp: string) => {
//   const redisKey = `otp:${email}`;
//   const saveOtp = await redisClient.get(redisKey);
//   if (!saveOtp) {
//     throw new ApiError(StatusCodes.UNAUTHORIZED, "Invalid OTP");
//   }
//   if (saveOtp !== otp) {
//     throw new ApiError(StatusCodes.UNAUTHORIZED, "Invalid OTP");
//   }

//   await prisma.user.update({
//     where: {
//       email,
//     },
//     data: {
//       isVerified: true,
//     },
//   });
//   await redisClient.del(redisKey);
// };
// export const OtpServices = { sendOTP, verifyOTP };
