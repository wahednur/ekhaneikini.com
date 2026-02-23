/* eslint-disable @typescript-eslint/no-explicit-any */
import {
  AddressType,
  PasswordChangeVia,
  Prisma,
  UserStatus,
} from "@prisma/client";
import { AddressCreateInput } from "@prisma/models";
import envVars from "app/config/env";
import ApiError from "app/errors/ApiError";
import { prisma } from "app/lib/prisma";
import { pagination } from "app/shared/pagination/pagination";
import { generateId } from "app/utils/generateId";
import normalizeJson from "app/utils/normalizeJson";
import { sanitizeUser } from "app/utils/sanitizeUser";
import bcrypt from "bcryptjs";
import { StatusCodes } from "http-status-codes";
import { OtpChannel, otpService, OtpType } from "../otp/otp.service";
import { UpdateProfilePayload } from "./user.interface";
import { UserRepository } from "./user.repository";

const getMe = async (userId: string) => {
  const user = await prisma.user.findUnique({
    where: {
      id: userId,
    },
    include: {
      addresses: true,
      profile: true,
    },
  });
  const result = await sanitizeUser(user as Prisma.UserCreateInput);
  return result;
};

/** Get users by Admin and Super Admin */
const getUsers = async (query: any) => {
  const { users, total } = await UserRepository.findUsers(query);
  const paginate = pagination(query, total);
  return {
    meta: paginate,
    data: users,
  };
};

// SetPassword
const setPassword = async (userId: string, payload: { password: string }) => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { auths: true },
  });

  if (!user) {
    throw new ApiError(StatusCodes.NOT_FOUND, "User not found");
  }
  //Check password
  if (user.password) {
    throw new ApiError(
      StatusCodes.BAD_REQUEST,
      "Password already set for this account"
    );
  }

  // Must have at least one social login
  const hasSocial = user.auths.some(
    (auth) => auth.provider !== "EMAIL_PASSWORD"
  );

  if (!hasSocial) {
    throw new ApiError(
      StatusCodes.BAD_REQUEST,
      "Password can only be set after social login"
    );
  }

  // Hashed password
  const hashedPassword = await bcrypt.hash(
    payload.password,
    Number(envVars.BCRYPT_SALT)
  );

  // Transaction
  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: userId },
      data: {
        password: hashedPassword,
        passwordChangedAt: new Date(),
      },
    });

    // Save password history
    await tx.passwordHistory.create({
      data: {
        id: generateId(),
        userId: user.id,
        password: hashedPassword,
        changedVia: PasswordChangeVia.SELF,
      },
    });

    // Enabled EMAIL_PASSWORD auth provider
    await tx.authProvider.create({
      data: {
        id: generateId(),
        userId: user.id,
        provider: "EMAIL_PASSWORD",
        providerId: user.email ?? user.id,
      },
    });

    // Keep last 5 password
    const oldPasswords = await tx.passwordHistory.findMany({
      where: { userId: user.id },
      orderBy: { changedAt: "desc" },
      skip: 5,
    });
    if (oldPasswords.length > 0) {
      await tx.passwordHistory.deleteMany({
        where: {
          id: { in: oldPasswords.map((p) => p.id) },
        },
      });
    }
  });
  return {
    message:
      "Password set successfully. You can now login using email & password.",
  };
};

const updateProfile = async (userId: string, payload: UpdateProfilePayload) => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { profile: true, addresses: true },
  });

  if (!user) {
    throw new ApiError(StatusCodes.NOT_FOUND, "User not found");
  }

  await prisma.$transaction(async (tx) => {
    // Handle Profile update
    if (payload.profile) {
      const {
        socialLinks,
        preferences,
        dateOfBirth,
        hireDate,
        ...restProfile
      } = payload.profile;

      // Convert date strings to Date objects if needed
      const dateOfBirthDate = dateOfBirth ? new Date(dateOfBirth) : undefined;

      const hireDateDate = hireDate ? new Date(hireDate) : undefined;

      await tx.profile.upsert({
        where: { userId },
        update: {
          ...restProfile,
          ...(dateOfBirthDate && { dateOfBirth: dateOfBirthDate }),
          ...(hireDateDate && { hireDate: hireDateDate }),
          socialLinks: normalizeJson(socialLinks),
          preferences: normalizeJson(preferences),
        },
        create: {
          id: generateId(),
          userId,
          ...restProfile,
          ...(dateOfBirthDate && { dateOfBirth: dateOfBirthDate }),
          ...(hireDateDate && { hireDate: hireDateDate }),
          socialLinks: normalizeJson(socialLinks),
          preferences: normalizeJson(preferences),
        },
      });
    }

    // Handle Address updates
    if (payload.addresses && payload.addresses.length > 0) {
      for (const address of payload.addresses) {
        // Reset primary if needed
        if (address.isPrimary) {
          await tx.address.updateMany({
            where: { userId },
            data: { isPrimary: false },
          });
        }

        if (address.id) {
          // Update existing address
          await tx.address.update({
            where: {
              id: address.id,
              userId,
            },
            data: {
              addressType: address.addressType,
              line1: address.line1,
              line2: address.line2,
              city: address.city,
              state: address.state,
              postalCode: address.postalCode,
              country: address.country,
              latitude: address.latitude,
              longitude: address.longitude,
              isPrimary: address.isPrimary,
              label: address.label,
            },
          });
        } else {
          // Create new address
          await tx.address.create({
            data: {
              id: generateId(),
              userId,
              addressType: address.addressType ?? AddressType.HOME,
              line1: address.line1,
              line2: address.line2,
              city: address.city,
              state: address.state,
              postalCode: address.postalCode,
              country: address.country ?? "Bangladesh",
              latitude: address.latitude,
              longitude: address.longitude,
              isPrimary: address.isPrimary ?? false,
              label: address.label,
            },
          });
        }
      }
    }
  });

  return { message: "Profile and address updated successfully" };
};

const updateAddress = async (
  userId: string,
  payload: Partial<AddressCreateInput>
) => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { addresses: true },
  });

  if (!user) {
    throw new ApiError(StatusCodes.NOT_FOUND, "User not found");
  }

  if (user.addresses.length > 0) {
    await prisma.address.updateMany({
      where: { userId, id: payload.id },

      data: {
        // id: generateId(),
        label: payload.label,
        line1: payload.line1,
        line2: payload.line2,
        postalCode: payload.postalCode,
        isPrimary: payload.isPrimary,
        city: payload.city,
        state: payload.state,
        country: payload.country,
        userId: userId,
      },
    });
  }

  await prisma.address.create({
    data: {
      id: generateId(),
      label: payload.label,
      line1: payload.line1,
      line2: payload.line2,
      postalCode: payload.postalCode,
      isPrimary: payload.isPrimary,
      city: payload.city,
      state: payload.state,
      country: payload.country,
      userId: userId,
    },
  });
};

const updateProfileImage = async (userId: string, img: string) => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { addresses: true },
  });

  if (!user) {
    throw new ApiError(StatusCodes.NOT_FOUND, "User not found");
  }
  await prisma.$transaction(async (tx) => {
    await tx.profile.update({
      where: { userId },
      data: {
        avatar: img,
      },
    });
  });
  return { message: "Profile image update successfully" };
};

// Only admin permission
const deleteUser = async (requestUserId: string) => {
  const user = await prisma.user.findUnique({
    where: {
      id: requestUserId,
    },
  });

  if (!user) {
    throw new ApiError(StatusCodes.NOT_FOUND, "User not found");
  }
  await prisma.user.update({
    where: {
      id: requestUserId,
    },
    data: {
      status: UserStatus.DELETED,
    },
  });
  if (user.status === "DELETED") {
    throw new ApiError(StatusCodes.BAD_REQUEST, "User already deleted");
  }
  return { message: "Requested user account deleted successfully" };
};

const sendVerificationOTP = async (
  userId: string,
  channel: "EMAIL" | "PHONE"
) => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { profile: true },
  });

  if (!user) {
    throw new ApiError(StatusCodes.NOT_FOUND, "User not found");
  }

  if (user.isVerified) {
    throw new ApiError(StatusCodes.BAD_REQUEST, "User is already verified");
  }

  let identifier: string;
  let otpChannel: OtpChannel;

  if (channel === "EMAIL") {
    if (!user.email) {
      throw new ApiError(
        StatusCodes.BAD_REQUEST,
        "User does not have an email"
      );
    }
    identifier = user.email;
    otpChannel = OtpChannel.EMAIL;
  } else {
    if (!user.phone) {
      throw new ApiError(
        StatusCodes.BAD_REQUEST,
        "User does not have a phone number"
      );
    }
    identifier = user.phone;
    otpChannel = OtpChannel.PHONE;
  }

  // Send OTP using otpService
  const result = await otpService.sendOtp({
    channel: otpChannel,
    identifier,
    otpType: OtpType.VERIFICATION,
    userId: user.id,
    userData: {
      displayName: user.profile?.displayName,
      email: user.email,
      phone: user.phone,
    },
  });

  return result;
};

const verifyUserWithOTP = async (
  userId: string,
  channel: "EMAIL" | "PHONE",
  identifier: string,
  otp: string
) => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
  });

  if (!user) {
    throw new ApiError(StatusCodes.NOT_FOUND, "User not found");
  }

  // Validate OTP
  await otpService.validateVerificationOTP(
    userId,
    channel === "EMAIL" ? OtpChannel.EMAIL : OtpChannel.PHONE,
    identifier,
    otp
  );

  // Determine verification method
  let verifiedBy: any = channel === "EMAIL" ? "EMAIL" : "PHONE";
  let emailVerifiedAt = user.emailVerifiedAt;
  let phoneVerifiedAt = user.phoneVerifiedAt;

  // Update verification timestamps
  if (channel === "EMAIL") {
    emailVerifiedAt = new Date();
  } else {
    phoneVerifiedAt = new Date();
  }

  // Check if user is already verified by other method
  const currentVerifiedBy = user.verifiedBy;
  if (currentVerifiedBy === "EMAIL" && channel === "PHONE") {
    verifiedBy = "BOTH";
  } else if (currentVerifiedBy === "PHONE" && channel === "EMAIL") {
    verifiedBy = "BOTH";
  }

  // Update user verification status
  const updatedUser = await prisma.user.update({
    where: { id: userId },
    data: {
      isVerified: true,
      verifiedBy,
      emailVerifiedAt,
      phoneVerifiedAt,
    },
  });

  return {
    user: updatedUser,
    message: `User verified successfully by ${channel.toLowerCase()}`,
  };
};

// Direct verification without OTP (for admin)
const verifyUserDirectly = async (userId: string) => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
  });

  if (!user) {
    throw new ApiError(StatusCodes.NOT_FOUND, "User not found");
  }

  if (user.isVerified) {
    throw new ApiError(StatusCodes.BAD_REQUEST, "User already verified");
  }

  const updatedUser = await prisma.user.update({
    where: { id: userId },
    data: {
      isVerified: true,
      verifiedBy: "MANUAL",
    },
  });

  return updatedUser;
};

export const UserServices = {
  getMe,
  getUsers,
  setPassword,
  updateProfile,
  updateAddress,
  updateProfileImage,
  deleteUser,
  verifyUserWithOTP,
  sendVerificationOTP,
  verifyUserDirectly,
};
