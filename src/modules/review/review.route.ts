import { UserRole } from "@prisma/client";
import express from "express";
import { z } from "zod";
import auth from "../../middleware/auth.middleware.js";
import validateRequest from "../../middleware/validate.middleware.js";
import { ReviewController } from "./review.controller.js";

const router = express.Router();

const createReviewSchema = z.object({
  productId: z.string().min(1),
  orderId: z.string().optional(),
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().min(2, "Review comment is required"),
});

// Public
router.get("/home", ReviewController.getHomeReviews);
router.get("/product/:productId", ReviewController.getProductReviews);

// Customer
router.post(
  "/",
  auth(),
  validateRequest(createReviewSchema),
  ReviewController.createReview,
);

// Admin
router.get("/", auth(UserRole.ADMIN), ReviewController.getAllReviewsAdmin);
router.patch(
  "/:id/home-visibility",
  auth(UserRole.ADMIN),
  ReviewController.toggleHomeVisibility,
);
router.delete("/:id", auth(UserRole.ADMIN), ReviewController.deleteReview);

export const ReviewRoutes = router;
export default router;
