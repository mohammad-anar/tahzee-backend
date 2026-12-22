import { UserRole } from "@prisma/client";
import express from "express";
import auth from "../../middleware/auth.middleware.js";
import { fileUploadHandler } from "../../middleware/fileUpload.middleware.js";
import validateRequest from "../../middleware/validate.middleware.js";
import { ProductController } from "./product.controller.js";
import {
  createProductSchema,
  updateProductSchema,
} from "./product.validation.js";

const router = express.Router();

const uploadProductImages = fileUploadHandler("products").fields([
  { name: "primaryImage1", maxCount: 1 },
  { name: "primaryImage2", maxCount: 1 },
  { name: "galleryImages", maxCount: 12 },
]);

// Public routes
router.get("/", ProductController.getAllProducts);
router.get("/top-selling", ProductController.getTopSellingProducts);
router.get("/:id", ProductController.getProductByIdOrSlug);

// Admin routes
router.post(
  "/",
  auth(UserRole.ADMIN),
  uploadProductImages,
  validateRequest(createProductSchema),
  ProductController.createProduct,
);

router.patch(
  "/:id",
  auth(UserRole.ADMIN),
  uploadProductImages,
  validateRequest(updateProductSchema),
  ProductController.updateProduct,
);

router.delete("/:id", auth(UserRole.ADMIN), ProductController.deleteProduct);

export const ProductRoutes = router;
export default router;
