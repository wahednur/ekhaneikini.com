/* eslint-disable @typescript-eslint/no-explicit-any */
export interface IOTp {
  otp: string;
  email: string;
}

export interface SendOTPPayload {
  channel: "EMAIL" | "PHONE";
  email?: string;
  phone?: string;
}

export interface VerifyOTPPayload {
  channel: "EMAIL" | "PHONE";
  email?: string;
  phone?: string;
  otp?: string;
}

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

export interface SendOtpOptions {
  channel: OtpChannel;
  identifier: string; // email or phone
  otpType: OtpType;
  userId?: string;
  userData?: any;
}

export interface VerifyOtpOptions {
  channel: OtpChannel;
  identifier: string;
  otp: string;
  otpType: OtpType;
}
