import catchAsync from "app/utils/catchAsync";
import sendResponse from "app/utils/sendResponse";
import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import { otpService } from "./otp.service";

const sendOTP = catchAsync(async (req: Request, res: Response) => {
  const result = await otpService.sendOtp(req.body);

  sendResponse(res, {
    statusCode: StatusCodes.OK,
    success: true,
    message: result.message,
    data: {
      channel: result.channel,
    },
  });
});

const verifyOTP = catchAsync(async (req: Request, res: Response) => {
  const result = await otpService.verifyOtp(req.body);

  sendResponse(res, {
    statusCode: StatusCodes.OK,
    success: true,
    message: "Verification successful",
    data: result,
  });
});

export const OtpControllers = {
  sendOTP,
  verifyOTP,
};
