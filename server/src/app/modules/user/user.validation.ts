import { AddressType, Gender } from "@prisma/enums";
import z from "zod";

export const createUserZodSchema = z.object({
  firstName: z.string().min(2),
  lastName: z.string().min(2),
  email: z.email(),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters long")
    .max(32, "Password must be a maximum of 32 characters long")
    .refine((password) => /[A-Z]/.test(password), {
      message: "Password must contain at least one uppercase letter",
    })
    .refine((password) => /[a-z]/.test(password), {
      message: "Password must contain at least one lowercase letter",
    })
    .refine((password) => /[0-9]/.test(password), {
      message: "Password must contain at least one number",
    })
    .refine((password) => /[!@#$%^&*]/.test(password), {
      message:
        "Password must contain at least one special character (!@#$%^&*)",
    }),
});

export const UpdateProfilePayloadSchema = z
  .object({
    profile: z
      .object({
        firstName: z.string().optional(),
        lastName: z.string().optional(),
        displayName: z.string().optional(),
        gender: z
          .string()
          .transform((val) => val.toUpperCase())
          .pipe(z.enum(Gender))
          .optional(),
        dateOfBirth: z.union([z.string(), z.date()]).optional(),
        bio: z.string().optional(),
        language: z.string().optional(),
        timezone: z.string().optional(),
        avatar: z.string().optional(),

        title: z.string().optional(),
        department: z.string().optional(),
        employeeId: z.string().optional(),
        hireDate: z.union([z.string(), z.date()]).optional(),

        socialLinks: z.any().nullable().optional(),
        emergencyContact: z.string().optional(),
        emergencyName: z.string().optional(),
        preferences: z.any().nullable().optional(),
      })
      .optional(),

    addresses: z
      .union([
        z.array(
          z.object({
            id: z.string().optional(),
            addressType: z.enum(AddressType).optional(),
            line1: z.string(),
            line2: z.string().optional(),
            city: z.string(),
            state: z.string().optional(),
            postalCode: z.string(),
            country: z.string().optional(),
            latitude: z.number().optional(),
            longitude: z.number().optional(),
            isPrimary: z.boolean().optional(),
            label: z.string().optional(),
          })
        ),
        z.object({
          id: z.string().optional(),
          addressType: z.enum(AddressType).optional(),
          line1: z.string(),
          line2: z.string().optional(),
          city: z.string(),
          state: z.string().optional(),
          postalCode: z.string(),
          country: z.string().optional(),
          latitude: z.number().optional(),
          longitude: z.number().optional(),
          isPrimary: z.boolean().optional(),
          label: z.string().optional(),
        }),
      ])
      .optional(),
  })
  .transform((data) => {
    // Transform single address to array
    if (data.addresses && !Array.isArray(data.addresses)) {
      return {
        ...data,
        addresses: [data.addresses],
      };
    }
    return data;
  });

export const sendVerificationOTPSchema = z.object({
  userId: z.string(),
  channel: z.enum(["EMAIL", "PHONE"]),
});

export const verifyUserWithOTPSchema = z.object({
  userId: z.string(),
  channel: z.enum(["EMAIL", "PHONE"]),
  identifier: z.string(),
  otp: z.string().length(6),
});

export const verifyUserDirectlySchema = z.object({
  userId: z.string(),
});

export const UserValidations = {
  sendVerificationOTPSchema: z.object({ body: sendVerificationOTPSchema }),
  verifyUserWithOTPSchema: z.object({ body: verifyUserWithOTPSchema }),
  verifyUserDirectlySchema: z.object({ body: verifyUserDirectlySchema }),
};
