import { z } from "zod";

export const createCategorySchema = z.object({
  name: z.string().min(1, "Category name is required"),
  isActive: z.boolean().optional(),
  showInNav: z.boolean().optional(),
  sortOrder: z.number().int().optional(),
});

export const updateCategorySchema = z.object({
  name: z.string().min(1).optional(),
  isActive: z.boolean().optional(),
  showInNav: z.boolean().optional(),
  sortOrder: z.number().int().optional(),
});

export const createSubCategorySchema = z.object({
  name: z.string().min(1, "Sub-category name is required"),
  categoryId: z.string().min(1, "Parent category is required"),
  isActive: z.boolean().optional(),
  showInNav: z.boolean().optional(),
  sortOrder: z.number().int().optional(),
});

export const updateSubCategorySchema = z.object({
  name: z.string().min(1).optional(),
  categoryId: z.string().min(1).optional(),
  isActive: z.boolean().optional(),
  showInNav: z.boolean().optional(),
  sortOrder: z.number().int().optional(),
});
