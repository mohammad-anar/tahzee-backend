import express from "express";
import auth from "../../middleware/auth.middleware.js";
import { fileUploadHandler } from "../../middleware/fileUpload.middleware.js";
import { slidingWindowRateLimit } from "../../middleware/rateLimit.middleware.js";
import validateRequest from "../../middleware/validate.middleware.js";
import { AuthController } from "./auth.controller.js";
import { AuthValidation } from "./auth.validation.js";

const router = express.Router();

const authLimiter = slidingWindowRateLimit({
  windowSeconds: 60,
  maxRequests: 20,
  keyPrefix: "rl:auth",
  message: "Too many auth attempts, please try again in a minute.",
});

router.post(
  "/register",
  authLimiter,
  fileUploadHandler("avatars").any(),
  validateRequest(AuthValidation.registerZodSchema),
  AuthController.registerUser,
);

router.post(
  "/login",
  authLimiter,
  validateRequest(AuthValidation.loginZodSchema),
  AuthController.loginUser,
);

router.post(
  "/refresh-token",
  validateRequest(AuthValidation.refreshTokenZodSchema),
  AuthController.refreshToken,
);

router.post(
  "/change-password",
  auth(),
  validateRequest(AuthValidation.changePasswordZodSchema),
  AuthController.changePassword,
);

router.post(
  "/forgot-password",
  authLimiter,
  validateRequest(AuthValidation.forgotPasswordZodSchema),
  AuthController.forgotPassword,
);

router.post(
  "/reset-password",
  validateRequest(AuthValidation.resetPasswordZodSchema),
  AuthController.resetPassword,
);

router.get("/me", auth(), AuthController.getMe);

export const AuthRoutes = router;
export default router;
