import { Prisma } from "@prisma/client";
import { AddressType, Gender, Role } from "@prisma/enums";

export interface IUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  password?: string;
  phone?: string;
  photo?: string;
}

export interface UpdateProfilePayload {
  profile?: {
    firstName?: string;
    lastName?: string;
    displayName?: string;
    gender?: Gender;
    dateOfBirth?: Date;
    bio?: string;
    language?: string;
    timezone?: string;
    avatar?: string;

    title?: string;
    department?: string;
    employeeId?: string;
    hireDate?: Date;

    socialLinks?: Prisma.JsonValue | null;
    emergencyContact?: string;
    emergencyName?: string;
    preferences?: Prisma.JsonValue | null;
  };

  addresses?: {
    id?: string;
    addressType?: AddressType;
    line1: string;
    line2?: string;
    city: string;
    state?: string;
    postalCode: string;
    country?: string;
    latitude?: number;
    longitude?: number;
    isPrimary?: boolean;
    label?: string;
  }[];
}
