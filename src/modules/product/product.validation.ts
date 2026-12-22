import { z } from "zod";

const sizeItemSchema = z.object({
  size: z.string().min(1),
  stock: z.coerce.number().int().min(0),
});

export const createProductSchema = z.object({
  title: z.string().min(1, "Product title is required"),
  description: z.string().min(1, "Description is required"),
  price: z.coerce.number().positive("Price must be greater than 0"),
  discountPercent: z.coerce.number().min(0).max(99).optional().default(0),
  categoryId: z.string().min(1, "Category is required"),
  subCategoryId: z.string().optional().nullable(),
  isActive: z.union([z.boolean(), z.string()]).optional(),
  shippingNote: z.string().optional().nullable(),
  sizes: z.union([z.array(sizeItemSchema), z.string()]).optional(),
});

export const updateProductSchema = z.object({
  title: z.string().min(1).optional(),
  description: z.string().min(1).optional(),
  price: z.coerce.number().positive().optional(),
  discountPercent: z.coerce.number().min(0).max(99).optional(),
  categoryId: z.string().min(1).optional(),
  subCategoryId: z.string().optional().nullable(),
  isActive: z.union([z.boolean(), z.string()]).optional(),
  shippingNote: z.string().optional().nullable(),
  sizes: z.union([z.array(sizeItemSchema), z.string()]).optional(),
  existingGalleryImages: z.union([z.array(z.string()), z.string()]).optional(),
});
