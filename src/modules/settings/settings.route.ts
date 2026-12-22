import { UserRole } from "@prisma/client";
import express from "express";
import auth from "../../middleware/auth.middleware.js";
import { SettingsController } from "./settings.controller.js";

const router = express.Router();

router.get("/", SettingsController.getSettings);
router.patch("/", auth(UserRole.ADMIN), SettingsController.updateSettings);
router.get(
  "/analytics",
  auth(UserRole.ADMIN),
  SettingsController.getAdminAnalytics,
);

export const SettingsRoutes = router;
export default router;
