import { UserRole } from "@prisma/client";
import express from "express";
import auth from "../../middleware/auth.middleware.js";
import validateRequest from "../../middleware/validate.middleware.js";
import { CategoryController } from "./category.controller.js";
import {
  createCategorySchema,
  createSubCategorySchema,
  updateCategorySchema,
  updateSubCategorySchema,
} from "./category.validation.js";

const router = express.Router();

// Public routes
router.get("/", CategoryController.getAllCategories);
router.get("/nav", CategoryController.getNavCategories);
router.get("/sub-categories", CategoryController.getAllSubCategories);

// Admin Category routes
router.post(
  "/",
  auth(UserRole.ADMIN),
  validateRequest(createCategorySchema),
  CategoryController.createCategory,
);
router.patch(
  "/:id",
  auth(UserRole.ADMIN),
  validateRequest(updateCategorySchema),
  CategoryController.updateCategory,
);
router.delete(
  "/:id",
  auth(UserRole.ADMIN),
  CategoryController.deleteCategory,
);

// Admin Sub-Category routes
router.post(
  "/sub-categories",
  auth(UserRole.ADMIN),
  validateRequest(createSubCategorySchema),
  CategoryController.createSubCategory,
);
router.patch(
  "/sub-categories/:id",
  auth(UserRole.ADMIN),
  validateRequest(updateSubCategorySchema),
  CategoryController.updateSubCategory,
);
router.delete(
  "/sub-categories/:id",
  auth(UserRole.ADMIN),
  CategoryController.deleteSubCategory,
);

export const CategoryRoutes = router;
export default router;
