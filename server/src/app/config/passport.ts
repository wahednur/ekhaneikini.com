/* eslint-disable @typescript-eslint/no-explicit-any */
import { AuthProviderType, Role, UserStatus } from "@prisma/enums";
import { prisma } from "app/lib/prisma";
import { generateId } from "app/utils/generateId";
import bcrypt from "bcryptjs";
import passport from "passport";
import {
  Strategy as GoogleStrategy,
  Profile,
  VerifyCallback,
} from "passport-google-oauth20";
import { Strategy as LocalStrategy } from "passport-local";
import envVars from "./env";

passport.use(
  new LocalStrategy(
    { usernameField: "email", passwordField: "password" },
    async (email: string, password: string, done) => {
      try {
        const user = await prisma.user.findUnique({
          where: { email },
        });

        if (!user) {
          return done(null, false, {
            message: "Invalid email or password",
          });
        }

        if (user.status === UserStatus.BLOCKED) {
          return done(null, false, {
            message: "Your account is locked. Please contact support.",
          });
        }
        if (user.status === UserStatus.SUSPENDED) {
          return done(null, false, {
            message: "Your account is suspended. Please contact support.",
          });
        }

        if (user.status === UserStatus.INACTIVE) {
          return done(null, false, {
            message: "Your account is inactive. Please verify your email.",
          });
        }

        if (user.status === UserStatus.DELETED) {
          return done(null, false, {
            message: "Account not found",
          });
        }

        const isPasswordValid = await bcrypt.compare(
          password,
          user.password as string
        );

        if (!isPasswordValid) {
          return done(null, false, {
            message: "Invalid email or password",
          });
        }

        return done(null, user);
      } catch (error) {
        return done(error);
      }
    }
  )
);

passport.use(
  new GoogleStrategy(
    {
      clientID: envVars.GOOGLE_CLIENT_ID,
      clientSecret: envVars.GOOGLE_CLIENT_SECRET,
      callbackURL: envVars.GOOGLE_CALLBACK_URL,
    },
    async (
      accessToken: string,
      refreshToken: string,
      profile: Profile,
      done: VerifyCallback
    ) => {
      try {
        const email = profile.emails?.[0].value;
        if (!email) {
          return done(null, false, { message: "No email found" });
        }
        let user = await prisma.user.findUnique({
          where: { email },
        });

        if (user && !user.isVerified) {
          return done(null, false, { message: "User not verified" });
        }
        if (!user) {
          user = await prisma.user.create({
            data: {
              id: generateId(),
              email,
              role: Role.USER,
              isVerified: true,
              profile: {
                create: {
                  id: generateId(),
                  displayName: profile.displayName,
                  avatar: profile.photos?.[0].value,
                },
              },
              auths: {
                create: {
                  id: generateId(),
                  provider: AuthProviderType.GOOGLE,
                  providerId: email,
                },
              },
            },
          });
        }
        return done(null, user);
      } catch (error) {
        done(error);
      }
    }
  )
);

passport.serializeUser((user: any, done) => {
  done(null, user.id);
});

passport.deserializeUser(async (id: string, done) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        email: true,
        role: true,
        isVerified: true,
      },
    });

    done(null, user);
  } catch (error) {
    done(error);
  }
});
