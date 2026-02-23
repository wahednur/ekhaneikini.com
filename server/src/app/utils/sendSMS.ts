/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable no-console */
import envVars from "app/config/env";
import ApiError from "app/errors/ApiError";
import { StatusCodes } from "http-status-codes";
import twilio from "twilio";

// Validate Twilio credentials
const validateTwilioCredentials = () => {
  if (!envVars.TWILIO_ACCOUNT_SID) {
    throw new ApiError(
      StatusCodes.INTERNAL_SERVER_ERROR,
      "Twilio Account SID is not configured"
    );
  }

  if (!envVars.TWILIO_ACCOUNT_SID.startsWith("AC")) {
    throw new ApiError(
      StatusCodes.INTERNAL_SERVER_ERROR,
      `Invalid Twilio Account SID format. Must start with 'AC'. Current: ${envVars.TWILIO_ACCOUNT_SID?.substring(
        0,
        5
      )}...`
    );
  }

  if (!envVars.TWILIO_AUTH_TOKEN) {
    throw new ApiError(
      StatusCodes.INTERNAL_SERVER_ERROR,
      "Twilio Auth Token is not configured"
    );
  }

  if (!envVars.TWILIO_PHONE_NUMBER) {
    throw new ApiError(
      StatusCodes.INTERNAL_SERVER_ERROR,
      "Twilio Phone Number is not configured"
    );
  }

  return true;
};

// Initialize Twilio client
const getTwilioClient = () => {
  try {
    validateTwilioCredentials();

    const client = twilio(
      envVars.TWILIO_ACCOUNT_SID,
      envVars.TWILIO_AUTH_TOKEN
    );

    return client;
  } catch (error) {
    console.error("Twilio client initialization failed:", error);
    throw error;
  }
};

interface SendSMSOptions {
  to: string;
  message: string;
  from?: string;
}

interface SMSResponse {
  success: boolean;
  messageId?: string;
  error?: string;
}

export const sendSMS = async (
  options: SendSMSOptions
): Promise<SMSResponse> => {
  try {
    // If SMS is disabled in development, log instead of sending
    if (envVars.NODE_ENV === "development" && envVars.DISABLE_SMS === "true") {
      console.log("📱 [SMS DISABLED IN DEV] To:", options.to);
      console.log("📱 [SMS DISABLED IN DEV] Message:", options.message);
      return {
        success: true,
        messageId: "dev-mock-id",
      };
    }

    const client = getTwilioClient();

    const response = await client.messages.create({
      body: options.message,
      from: options.from || envVars.TWILIO_PHONE_NUMBER,
      to: options.to,
    });

    console.log(`✅ SMS sent to ${options.to}. SID: ${response.sid}`);

    return {
      success: true,
      messageId: response.sid,
    };
  } catch (error: any) {
    console.error("❌ SMS sending failed:", error.message);

    // Provide user-friendly error messages
    let errorMessage = "Failed to send SMS";
    if (error.code === 21211) {
      errorMessage = "Invalid phone number format";
    } else if (error.code === 21608) {
      errorMessage = "Twilio phone number not verified";
    } else if (error.code === 20003) {
      errorMessage = "Invalid Twilio credentials";
    }

    // In development, still return success but log error
    if (envVars.NODE_ENV === "development") {
      console.log("📱 [DEV FALLBACK] Would send SMS to:", options.to);
      console.log("📱 [DEV FALLBACK] Message:", options.message);
      return {
        success: true,
        messageId: "dev-fallback-id",
      };
    }

    throw new ApiError(
      StatusCodes.INTERNAL_SERVER_ERROR,
      `${errorMessage}: ${error.message}`
    );
  }
};

// Mock SMS service for development/testing
export const sendMockSMS = async (
  options: SendSMSOptions
): Promise<SMSResponse> => {
  console.log("📱 [MOCK SMS] To:", options.to);
  console.log("📱 [MOCK SMS] Message:", options.message);
  console.log(
    "📱 [MOCK SMS] OTP would be:",
    options.message.match(/\d{6}/)?.[0] || "No OTP found"
  );

  return {
    success: true,
    messageId: "mock-" + Date.now(),
  };
};

// Choose SMS service based on environment
export const smsService = {
  send: envVars.NODE_ENV === "production" ? sendSMS : sendMockSMS,
};
