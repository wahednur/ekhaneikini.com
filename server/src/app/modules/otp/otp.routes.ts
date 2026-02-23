import { Router } from "express";
import { OtpControllers } from "./otp.controller";

const router = Router();

router.post("/send-otp", OtpControllers.sendOTP);
router.post("/verify-otp", OtpControllers.verifyOTP);

export const OtpRoutes = router;
