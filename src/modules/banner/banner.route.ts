import { UserRole } from "@prisma/client";
import express from "express";
import auth from "../../middleware/auth.middleware.js";
import { fileUploadHandler } from "../../middleware/fileUpload.middleware.js";
import { BannerController } from "./banner.controller.js";

const router = express.Router();

router.get("/", BannerController.getBanners);

router.post(
  "/",
  auth(UserRole.ADMIN),
  fileUploadHandler("banners").single("bannerImage"),
  BannerController.createBanner,
);

router.patch(
  "/:id",
  auth(UserRole.ADMIN),
  fileUploadHandler("banners").single("bannerImage"),
  BannerController.updateBanner,
);

router.delete("/:id", auth(UserRole.ADMIN), BannerController.deleteBanner);

export const BannerRoutes = router;
export default router;
