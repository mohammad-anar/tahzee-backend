import { StatusCodes } from "http-status-codes";
import slugify from "slugify";
import prisma from "../../config/prisma.js";
import ApiError from "../../utils/ApiError.js";
import {
  CACHE_KEYS,
  getCache,
  invalidateCache,
  invalidateCacheByPattern,
  setCache,
} from "../../utils/cache.js";

const makeSlug = (name: string) =>
  slugify.default
    ? slugify.default(name, { lower: true, strict: true })
    : (slugify as unknown as (s: string, o?: object) => string)(name, {
        lower: true,
        strict: true,
      });

const invalidateCategoryCaches = async () => {
  await invalidateCache(CACHE_KEYS.CATEGORIES_ALL, CACHE_KEYS.CATEGORIES_NAV);
  await invalidateCacheByPattern(`${CACHE_KEYS.PRODUCTS_LIST_PREFIX}*`);
};

const getAllCategories = async (includeInactive = false) => {
  if (!includeInactive) {
    const cached = await getCache(CACHE_KEYS.CATEGORIES_ALL);
    if (cached) return cached;
  }

  const categories = await prisma.category.findMany({
    where: includeInactive ? {} : { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    include: {
      subCategories: {
        where: includeInactive ? {} : { isActive: true },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      },
    },
  });

  if (!includeInactive) {
    await setCache(CACHE_KEYS.CATEGORIES_ALL, categories, 600);
  }
  return categories;
};

const getNavCategories = async () => {
  const cached = await getCache(CACHE_KEYS.CATEGORIES_NAV);
  if (cached) return cached;

  const categories = await prisma.category.findMany({
    where: { isActive: true, showInNav: true },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    include: {
      subCategories: {
        where: { isActive: true, showInNav: true },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      },
    },
  });

  // Also include standalone nav-enabled subcategories whose parent might not be in nav
  const navSubCategories = await prisma.subCategory.findMany({
    where: { isActive: true, showInNav: true },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    include: { category: { select: { id: true, name: true, slug: true } } },
  });

  const payload = { categories, navSubCategories };
  await setCache(CACHE_KEYS.CATEGORIES_NAV, payload, 600);
  return payload;
};

const createCategory = async (data: {
  name: string;
  isActive?: boolean;
  showInNav?: boolean;
  sortOrder?: number;
}) => {
  let slug = makeSlug(data.name);
  const exists = await prisma.category.findUnique({ where: { slug } });
  if (exists) {
    slug = `${slug}-${Date.now().toString(36)}`;
  }

  const category = await prisma.category.create({
    data: {
      name: data.name,
      slug,
      isActive: data.isActive ?? true,
      showInNav: data.showInNav ?? false,
      sortOrder: data.sortOrder ?? 0,
    },
  });
  await invalidateCategoryCaches();
  return category;
};

const updateCategory = async (
  id: string,
  data: {
    name?: string;
    isActive?: boolean;
    showInNav?: boolean;
    sortOrder?: number;
  },
) => {
  const existing = await prisma.category.findUnique({ where: { id } });
  if (!existing) {
    throw new ApiError(StatusCodes.NOT_FOUND, "Category not found");
  }

  const updateData: Record<string, unknown> = { ...data };
  if (data.name && data.name !== existing.name) {
    let slug = makeSlug(data.name);
    const conflict = await prisma.category.findFirst({
      where: { slug, NOT: { id } },
    });
    if (conflict) slug = `${slug}-${Date.now().toString(36)}`;
    updateData.slug = slug;
  }

  const updated = await prisma.category.update({
    where: { id },
    data: updateData,
  });
  await invalidateCategoryCaches();
  return updated;
};

const deleteCategory = async (id: string) => {
  const existing = await prisma.category.findUnique({ where: { id } });
  if (!existing) {
    throw new ApiError(StatusCodes.NOT_FOUND, "Category not found");
  }

  const productCount = await prisma.product.count({
    where: { categoryId: id },
  });
  if (productCount > 0) {
    throw new ApiError(
      StatusCodes.BAD_REQUEST,
      "Cannot delete category with existing products. Set it to inactive instead.",
    );
  }

  await prisma.category.delete({ where: { id } });
  await invalidateCategoryCaches();
  return { id };
};

const getAllSubCategories = async (categoryId?: string, includeInactive = false) => {
  return prisma.subCategory.findMany({
    where: {
      ...(categoryId ? { categoryId } : {}),
      ...(includeInactive ? {} : { isActive: true }),
    },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    include: {
      category: { select: { id: true, name: true, slug: true } },
    },
  });
};

const createSubCategory = async (data: {
  name: string;
  categoryId: string;
  isActive?: boolean;
  showInNav?: boolean;
  sortOrder?: number;
}) => {
  const parent = await prisma.category.findUnique({
    where: { id: data.categoryId },
  });
  if (!parent) {
    throw new ApiError(StatusCodes.NOT_FOUND, "Parent category not found");
  }

  let slug = makeSlug(data.name);
  const exists = await prisma.subCategory.findUnique({ where: { slug } });
  if (exists) {
    slug = `${slug}-${Date.now().toString(36)}`;
  }

  const subCategory = await prisma.subCategory.create({
    data: {
      name: data.name,
      slug,
      categoryId: data.categoryId,
      isActive: data.isActive ?? true,
      showInNav: data.showInNav ?? false,
      sortOrder: data.sortOrder ?? 0,
    },
    include: { category: { select: { id: true, name: true, slug: true } } },
  });
  await invalidateCategoryCaches();
  return subCategory;
};

const updateSubCategory = async (
  id: string,
  data: {
    name?: string;
    categoryId?: string;
    isActive?: boolean;
    showInNav?: boolean;
    sortOrder?: number;
  },
) => {
  const existing = await prisma.subCategory.findUnique({ where: { id } });
  if (!existing) {
    throw new ApiError(StatusCodes.NOT_FOUND, "Sub-category not found");
  }

  const updateData: Record<string, unknown> = { ...data };
  if (data.name && data.name !== existing.name) {
    let slug = makeSlug(data.name);
    const conflict = await prisma.subCategory.findFirst({
      where: { slug, NOT: { id } },
    });
    if (conflict) slug = `${slug}-${Date.now().toString(36)}`;
    updateData.slug = slug;
  }

  const updated = await prisma.subCategory.update({
    where: { id },
    data: updateData,
    include: { category: { select: { id: true, name: true, slug: true } } },
  });
  await invalidateCategoryCaches();
  return updated;
};

const deleteSubCategory = async (id: string) => {
  const existing = await prisma.subCategory.findUnique({ where: { id } });
  if (!existing) {
    throw new ApiError(StatusCodes.NOT_FOUND, "Sub-category not found");
  }

  const productCount = await prisma.product.count({
    where: { subCategoryId: id },
  });
  if (productCount > 0) {
    throw new ApiError(
      StatusCodes.BAD_REQUEST,
      "Cannot delete sub-category with existing products. Set it to inactive instead.",
    );
  }

  await prisma.subCategory.delete({ where: { id } });
  await invalidateCategoryCaches();
  return { id };
};

export const CategoryService = {
  getAllCategories,
  getNavCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  getAllSubCategories,
  createSubCategory,
  updateSubCategory,
  deleteSubCategory,
};
