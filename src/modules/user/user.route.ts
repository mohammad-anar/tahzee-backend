import { UserRole } from "@prisma/client";
import express from "express";
import auth from "../../middleware/auth.middleware.js";
import { fileUploadHandler } from "../../middleware/fileUpload.middleware.js";
import { UserController } from "./user.controller.js";

const router = express.Router();

// Customer Dashboard & Profile routes
router.get("/dashboard-stats", auth(), UserController.getUserDashboardStats);
router.patch(
  "/profile",
  auth(),
  fileUploadHandler("avatars").single("profileImage"),
  UserController.updateMyProfile,
);

// Addresses
router.get("/addresses", auth(), UserController.getMyAddresses);
router.post("/addresses", auth(), UserController.createAddress);
router.patch("/addresses/:id", auth(), UserController.updateAddress);
router.delete("/addresses/:id", auth(), UserController.deleteAddress);

// Wishlist
router.get("/wishlist", auth(), UserController.getMyWishlist);
router.post("/wishlist/toggle", auth(), UserController.toggleWishlist);

// Admin Customer & IP Block routes
router.get(
  "/admin/customers",
  auth(UserRole.ADMIN),
  UserController.getAllCustomersAdmin,
);
router.patch(
  "/admin/customers/:id/status",
  auth(UserRole.ADMIN),
  UserController.updateCustomerStatusAdmin,
);
router.delete(
  "/admin/customers/:id",
  auth(UserRole.ADMIN),
  UserController.deleteCustomerAdmin,
);
router.patch(
  "/admin/customers/:id/password",
  auth(UserRole.ADMIN),
  UserController.changeCustomerPasswordAdmin,
);

router.get(
  "/admin/blocked-ips",
  auth(UserRole.ADMIN),
  UserController.getBlockedIpsAdmin,
);
router.post(
  "/admin/blocked-ips",
  auth(UserRole.ADMIN),
  UserController.blockIpAdmin,
);
router.delete(
  "/admin/blocked-ips/:id",
  auth(UserRole.ADMIN),
  UserController.unblockIpAdmin,
);

export const UserRoutes = router;
export default router;
