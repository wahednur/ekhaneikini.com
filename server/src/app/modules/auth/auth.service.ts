import { AuthProviderType, PasswordChangeVia, UserStatus } from "@prisma/enums";
import envVars from "app/config/env";
import ApiError from "app/errors/ApiError";
import { prisma } from "app/lib/prisma";
import { generateId } from "app/utils/generateId";
import { sanitizeUser } from "app/utils/sanitizeUser";
import { sendEmail } from "app/utils/sendEmail";
import bcrypt from "bcryptjs";
import { StatusCodes } from "http-status-codes";
import jwt, { JwtPayload } from "jsonwebtoken";
import z from "zod";
import { createUserZodSchema } from "../user/user.validation";

type createUserInput = z.infer<typeof createUserZodSchema>;
const createUser = async (payload: createUserInput) => {
  const { email, password, firstName, lastName } = payload;
  const isUserExist = await prisma.user.findUnique({
    where: {
      email,
    },
  });
  if (isUserExist) {
    throw new ApiError(
      StatusCodes.BAD_REQUEST,
      `An account already exists with the provided email address.`
    );
  }

  if (password.length < 8) {
    throw new ApiError(
      StatusCodes.BAD_REQUEST,
      "Password must be at least 8 characters long"
    );
  }

  const hashPassword = await bcrypt.hash(password, Number(envVars.BCRYPT_SALT));

  const userId = generateId();
  const profileId = generateId();
  const authId = generateId();

  // Create user and save in database using transaction
  const user = await prisma.$transaction(async (tx) => {
    const createUser = await tx.user.create({
      data: {
        id: userId,
        email,
        password: hashPassword,
        profile: {
          create: {
            id: profileId,
            firstName,
            lastName,
          },
        },
        auths: {
          create: {
            id: authId,
            provider: AuthProviderType.EMAIL_PASSWORD,
            providerId: email,
          },
        },
      },
    });

    // Insert initial password history
    await tx.passwordHistory.create({
      data: {
        id: generateId(),
        userId: userId,
        password: hashPassword,
        changedBy: PasswordChangeVia.SIGNUP,
      },
    });
    return createUser;
  });
  return sanitizeUser(user);
};

// Forgot Password
const forgotPassword = async (email: string) => {
  const user = await prisma.user.findUnique({
    where: {
      email,
    },
    include: {
      profile: true,
    },
  });
  if (!user) {
    throw new ApiError(StatusCodes.NOT_FOUND, "User not found");
  }
  if (
    user.status === UserStatus.INACTIVE ||
    user.status === UserStatus.BLOCKED ||
    user.status === UserStatus.DELETED
  ) {
    throw new ApiError(StatusCodes.BAD_REQUEST, `User is ${user.status}`);
  }
  const jwtPayload = {
    userId: user.id,
    email: user.email,
    role: user.role,
  };
  const restToken = jwt.sign(jwtPayload, envVars.JWT_SECRET, {
    expiresIn: "10m",
  });
  const resetUILink = `${envVars.FRONTEND_URL}/reset-password?id=${user.id}&token=${restToken}`;

  sendEmail({
    to: user.email as string,
    subject: "Password reset link",
    templateName: "forgetPassword",
    templateData: {
      name: user.profile?.displayName,
      resetUILink: resetUILink,
    },
  });
};

const resetPassword = async (
  userId: string,
  decodedToken: JwtPayload,
  newPassword: string
) => {
  if (userId !== decodedToken.userId) {
    throw new ApiError(StatusCodes.UNAUTHORIZED, "You are not authorize");
  }

  const user = await prisma.user.findUnique({
    where: {
      id: decodedToken.userId,
    },
  });
  if (!user) {
    throw new ApiError(StatusCodes.NOT_FOUND, "User not found");
  }
  const lastPasswords = await prisma.passwordHistory.findMany({
    where: { userId: user.id },
    orderBy: { changedAt: "desc" },
    take: 5,
  });

  // Reuse check
  for (const history of lastPasswords) {
    const isMatch = await bcrypt.compare(newPassword, history.password);
    if (isMatch) {
      throw new ApiError(
        StatusCodes.BAD_REQUEST,
        "You cannot reuse last 5 password"
      );
    }
  }
  const hashPassword = await bcrypt.hash(newPassword, envVars.BCRYPT_SALT);

  //Hash new password
  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: user.id },
      data: {
        password: hashPassword,
        passwordChangedAt: new Date(),
      },
    });

    //Insert password history
    await tx.passwordHistory.create({
      data: {
        id: generateId(),
        userId: user.id,
        password: hashPassword,
        changedVia: PasswordChangeVia.RESET,
      },
    });
    const oldPasswords = await tx.passwordHistory.findMany({
      where: { userId: user.id },
      orderBy: { changedAt: "asc" },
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
  return { message: "Password reset successfully" };
};

export const AuthServices = {
  createUser,
  forgotPassword,
  resetPassword,
};
