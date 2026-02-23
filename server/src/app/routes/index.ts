import { AuthRoutes } from "app/modules/auth/auth.route";
import { OtpRoutes } from "app/modules/otp/otp.routes";
import { UserRoutes } from "app/modules/user/user.route";
import { Router } from "express";

const router = Router();

const moduleRoutes = [
  {
    path: "/auth",
    route: AuthRoutes,
  },
  {
    path: "/user",
    route: UserRoutes,
  },
  {
    path: "/otp",
    route: OtpRoutes,
  },
];

moduleRoutes.forEach((route) => router.use(route.path, route.route));

export default router;
