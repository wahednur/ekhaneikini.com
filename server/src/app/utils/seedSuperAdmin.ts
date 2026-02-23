/* eslint-disable no-console */

import { AuthProviderType, Role, UserStatus, VerifiedBy } from "@prisma/enums";
import envVars from "app/config/env";
import { prisma } from "app/lib/prisma";
import bcrypt from "bcryptjs";
import { generateId } from "./generateId";
import { sanitizeUser } from "./sanitizeUser";

export const seeSeedSuperAdmin = async () => {
  try {
    const superAdmin = await prisma.user.findUnique({
      where: {
        email: envVars.SUPER_ADMIN_EMAIL,
      },
    });
    if (superAdmin) {
      console.log("Super admin already exist");
      return;
    }
    const hashedPassword = await bcrypt.hash(
      envVars.SUPER_ADMIN_PASS,
      Number(envVars.BCRYPT_SALT),
    );

    const createSuperUser = await prisma.user.create({
      data: {
        id: generateId(),
        email: envVars.SUPER_ADMIN_EMAIL,
        password: hashedPassword,
        role: Role.SUPER_ADMIN,
        verifiedBy: VerifiedBy.EMAIL,
        status: UserStatus.ACTIVE,
        emailVerifiedAt: new Date(),
        isVerified: true,
        // staffs: {
        //   create: {
        //     id: generateId(),
        //     role: StaffRole.CEO,
        //     employmentType: EmployeeType.FULL_TIME,
        //     designation:"CEO"
        //   },
        // },
        profile: {
          create: {
            id: generateId(),
            firstName: "Abdul Wahed",
            lastName: "Nur",
            displayName: `Abdul Wahed Nur`,
          },
        },
        auths: {
          create: {
            id: generateId(),
            provider: AuthProviderType.EMAIL_PASSWORD,
            providerId: envVars.SUPER_ADMIN_EMAIL,
          },
        },
      },
    });
    const result = sanitizeUser(createSuperUser);
    console.log("Super Admin created successfully \n");
    console.log(result);
  } catch (error) {
    console.log(error);
  }
};
