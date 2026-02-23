import { Role } from "@prisma/enums";
import { multerUpload } from "app/config/multer.config";
import { checkAuth } from "app/middlewares/checkAuth";
import { validationRequest } from "app/middlewares/validationRequest";
import { Router } from "express";
import { UserControllers } from "./user.controller";
import {
  sendVerificationOTPSchema,
  UpdateProfilePayloadSchema,
  verifyUserDirectlySchema,
  verifyUserWithOTPSchema,
} from "./user.validation";

const router = Router();

router.get("/me", checkAuth(...Object.values(Role)), UserControllers.getMe);

router.get(
  "/users",
  checkAuth(Role.SUPER_ADMIN, Role.ADMIN),
  UserControllers.getUsers
);
router.patch(
  "/set-password",
  checkAuth(...Object.values(Role)),
  UserControllers.setPassword
);
router.patch(
  "/update",
  checkAuth(...Object.values(Role)),
  multerUpload.single("file"),
  validationRequest(UpdateProfilePayloadSchema),

  UserControllers.updateProfile
);

router.patch(
  "/address",
  checkAuth(...Object.values(Role)),
  UserControllers.updateAddress
);
router.patch(
  "/img",
  checkAuth(...Object.values(Role)),
  multerUpload.single("file"),
  UserControllers.updateProfileImage
);

// Delete user by admin
router.patch(
  "/delete",
  checkAuth(Role.SUPER_ADMIN, Role.ADMIN),
  UserControllers.deleteUser
);

// Send verification OTP
router.post(
  "/send-verification-otp",
  checkAuth(Role.USER, Role.ADMIN, Role.SUPER_ADMIN),
  validationRequest(sendVerificationOTPSchema),
  UserControllers.sendVerificationOTP
);
// Verify user with OTP
router.post(
  "/verify-with-otp",
  checkAuth(Role.ADMIN, Role.USER, Role.SUPER_ADMIN),
  validationRequest(verifyUserWithOTPSchema),
  UserControllers.verifyUser
);

// Admin direct verification (without OTP)
router.patch(
  "/verify",
  checkAuth(Role.ADMIN, Role.SUPER_ADMIN),
  validationRequest(verifyUserDirectlySchema),
  UserControllers.verifyUserDirectly
);

export const UserRoutes = router;
