import { Prisma } from "@prisma/client";
import fs from "fs";
import path from "path";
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

const makeSlug = (title: string) =>
  slugify.default
    ? slugify.default(title, { lower: true, strict: true })
    : (slugify as unknown as (s: string, o?: object) => string)(title, {
        lower: true,
        strict: true,
      });

export const invalidateProductCaches = async (productIdOrSlug?: string) => {
  await invalidateCache(CACHE_KEYS.PRODUCTS_TOP_SELLING);
  await invalidateCacheByPattern(`${CACHE_KEYS.PRODUCTS_LIST_PREFIX}*`);
  if (productIdOrSlug) {
    await invalidateCache(
      `${CACHE_KEYS.PRODUCT_DETAIL_PREFIX}${productIdOrSlug}`,
    );
  } else {
    await invalidateCacheByPattern(`${CACHE_KEYS.PRODUCT_DETAIL_PREFIX}*`);
  }
};

function deleteLocalUploadFile(uploadUrl?: string | null) {
  if (!uploadUrl || !uploadUrl.startsWith("/uploads/")) return;
  try {
    const relative = uploadUrl.replace(/^\/uploads\//, "");
    const absPath = path.resolve(process.cwd(), "uploads", relative);
    const uploadsRoot = path.resolve(process.cwd(), "uploads");
    if (absPath.startsWith(uploadsRoot) && fs.existsSync(absPath)) {
      fs.unlinkSync(absPath);
    }
  } catch {
    // Ignore file cleanup errors
  }
}

function computeDiscountPrice(price: number, discountPercent = 0): number | null {
  if (!discountPercent || discountPercent <= 0) return null;
  return Math.round(price - (price * discountPercent) / 100);
}

interface ProductQuery {
  category?: string;
  subCategory?: string;
  search?: string;
  sort?: string;
  page?: number;
  limit?: number;
  includeInactive?: boolean;
}

const getAllProducts = async (query: ProductQuery) => {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(query.limit) || 10));
  const skip = (page - 1) * limit;
  const includeInactive = Boolean(query.includeInactive);

  const cacheKey = `${CACHE_KEYS.PRODUCTS_LIST_PREFIX}${JSON.stringify({
    ...query,
    page,
    limit,
    includeInactive,
  })}`;

  if (!includeInactive) {
    const cached = await getCache<{
      data: unknown[];
      meta: { page: number; limit: number; total: number; totalPages: number };
    }>(cacheKey);
    if (cached) return cached;
  }

  const where: Prisma.ProductWhereInput = {
    ...(includeInactive ? {} : { isActive: true }),
    ...(query.category && query.category !== "all"
      ? {
          OR: [
            { categoryId: query.category },
            { category: { slug: query.category } },
          ],
        }
      : {}),
    ...(query.subCategory
      ? {
          subCategory: {
            OR: [{ id: query.subCategory }, { slug: query.subCategory }],
          },
        }
      : {}),
    ...(query.search
      ? {
          title: { contains: query.search, mode: "insensitive" },
        }
      : {}),
  };

  let orderBy: Prisma.ProductOrderByWithRelationInput = { createdAt: "desc" };
  if (query.sort === "price_asc") orderBy = { price: "asc" };
  else if (query.sort === "price_desc") orderBy = { price: "desc" };
  else if (query.sort === "top_selling") orderBy = { soldCount: "desc" };

  const [products, total] = await Promise.all([
    prisma.product.findMany({
      where,
      skip,
      take: limit,
      orderBy,
      include: {
        category: { select: { id: true, name: true, slug: true } },
        subCategory: { select: { id: true, name: true, slug: true } },
        sizes: { orderBy: { size: "asc" } },
      },
    }),
    prisma.product.count({ where }),
  ]);

  const result = {
    data: products,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };

  if (!includeInactive) {
    await setCache(cacheKey, result, 300);
  }
  return result;
};

const getTopSellingProducts = async (limit = 3) => {
  const cached = await getCache(CACHE_KEYS.PRODUCTS_TOP_SELLING);
  if (cached) return cached;

  const products = await prisma.product.findMany({
    where: { isActive: true },
    take: limit,
    orderBy: [{ soldCount: "desc" }, { createdAt: "desc" }],
    include: {
      category: { select: { id: true, name: true, slug: true } },
      subCategory: { select: { id: true, name: true, slug: true } },
      sizes: true,
    },
  });

  await setCache(CACHE_KEYS.PRODUCTS_TOP_SELLING, products, 300);
  return products;
};

const getProductByIdOrSlug = async (idOrSlug: string) => {
  const cacheKey = `${CACHE_KEYS.PRODUCT_DETAIL_PREFIX}${idOrSlug}`;
  const cached = await getCache(cacheKey);
  if (cached) return cached;

  const product = await prisma.product.findFirst({
    where: {
      OR: [{ id: idOrSlug }, { slug: idOrSlug }],
    },
    include: {
      category: { select: { id: true, name: true, slug: true } },
      subCategory: { select: { id: true, name: true, slug: true } },
      sizes: { orderBy: { size: "asc" } },
      reviews: {
        orderBy: { createdAt: "desc" },
        include: {
          user: {
            select: { id: true, firstName: true, lastName: true, profileImage: true },
          },
        },
      },
    },
  });

  if (!product) {
    throw new ApiError(StatusCodes.NOT_FOUND, "Product not found");
  }

  await setCache(cacheKey, product, 300);
  return product;
};

const createProduct = async (data: {
  title: string;
  description: string;
  price: number;
  discountPercent?: number;
  primaryImage1: string;
  primaryImage2: string;
  galleryImages?: string[];
  categoryId: string;
  subCategoryId?: string | null;
  isActive?: boolean;
  shippingNote?: string | null;
  sizes?: Array<{ size: string; stock: number }>;
}) => {
  let slug = makeSlug(data.title);
  const conflict = await prisma.product.findUnique({ where: { slug } });
  if (conflict) slug = `${slug}-${Date.now().toString(36)}`;

  const discountPercent = Number(data.discountPercent) || 0;
  const discountPrice = computeDiscountPrice(data.price, discountPercent);

  const product = await prisma.product.create({
    data: {
      title: data.title,
      slug,
      description: data.description,
      price: data.price,
      discountPercent,
      discountPrice,
      primaryImage1: data.primaryImage1,
      primaryImage2: data.primaryImage2,
      galleryImages: data.galleryImages || [],
      categoryId: data.categoryId,
      subCategoryId: data.subCategoryId || null,
      isActive: data.isActive ?? true,
      shippingNote: data.shippingNote || null,
      sizes: data.sizes?.length
        ? {
            create: data.sizes.map((s) => ({
              size: s.size,
              stock: s.stock,
              isSoldOut: s.stock <= 0,
            })),
          }
        : undefined,
    },
    include: {
      category: true,
      subCategory: true,
      sizes: true,
    },
  });

  await invalidateProductCaches();
  return product;
};

const updateProduct = async (
  id: string,
  data: {
    title?: string;
    description?: string;
    price?: number;
    discountPercent?: number;
    primaryImage1?: string;
    primaryImage2?: string;
    galleryImages?: string[];
    categoryId?: string;
    subCategoryId?: string | null;
    isActive?: boolean;
    shippingNote?: string | null;
    sizes?: Array<{ size: string; stock: number }>;
  },
) => {
  const existing = await prisma.product.findUnique({ where: { id } });
  if (!existing) {
    throw new ApiError(StatusCodes.NOT_FOUND, "Product not found");
  }

  const price = data.price ?? existing.price;
  const discountPercent =
    data.discountPercent !== undefined
      ? data.discountPercent
      : existing.discountPercent;
  const discountPrice = computeDiscountPrice(price, discountPercent);

  let slug = existing.slug;
  if (data.title && data.title !== existing.title) {
    slug = makeSlug(data.title);
    const conflict = await prisma.product.findFirst({
      where: { slug, NOT: { id } },
    });
    if (conflict) slug = `${slug}-${Date.now().toString(36)}`;
  }

  const updated = await prisma.$transaction(async (tx) => {
    if (data.sizes) {
      await tx.productSize.deleteMany({ where: { productId: id } });
      if (data.sizes.length > 0) {
        await tx.productSize.createMany({
          data: data.sizes.map((s) => ({
            productId: id,
            size: s.size,
            stock: s.stock,
            isSoldOut: s.stock <= 0,
          })),
        });
      }
    }

    return tx.product.update({
      where: { id },
      data: {
        ...(data.title !== undefined && { title: data.title, slug }),
        ...(data.description !== undefined && { description: data.description }),
        price,
        discountPercent,
        discountPrice,
        ...(data.primaryImage1 && { primaryImage1: data.primaryImage1 }),
        ...(data.primaryImage2 && { primaryImage2: data.primaryImage2 }),
        ...(data.galleryImages !== undefined && {
          galleryImages: data.galleryImages,
        }),
        ...(data.categoryId !== undefined && { categoryId: data.categoryId }),
        ...(data.subCategoryId !== undefined && {
          subCategoryId: data.subCategoryId || null,
        }),
        ...(data.isActive !== undefined && { isActive: data.isActive }),
        ...(data.shippingNote !== undefined && {
          shippingNote: data.shippingNote,
        }),
      },
      include: {
        category: true,
        subCategory: true,
        sizes: true,
      },
    });
  });

  await invalidateProductCaches();

  // Clean up replaced/removed local files after DB update succeeds
  if (data.primaryImage1 && data.primaryImage1 !== existing.primaryImage1) {
    deleteLocalUploadFile(existing.primaryImage1);
  }
  if (data.primaryImage2 && data.primaryImage2 !== existing.primaryImage2) {
    deleteLocalUploadFile(existing.primaryImage2);
  }
  if (data.galleryImages !== undefined) {
    const keptSet = new Set(data.galleryImages);
    for (const oldImg of existing.galleryImages) {
      if (!keptSet.has(oldImg)) {
        deleteLocalUploadFile(oldImg);
      }
    }
  }

  return updated;
};

const deleteProduct = async (id: string) => {
  const existing = await prisma.product.findUnique({ where: { id } });
  if (!existing) {
    throw new ApiError(StatusCodes.NOT_FOUND, "Product not found");
  }

  await prisma.product.delete({ where: { id } });
  deleteLocalUploadFile(existing.primaryImage1);
  deleteLocalUploadFile(existing.primaryImage2);
  for (const img of existing.galleryImages) {
    deleteLocalUploadFile(img);
  }
  await invalidateProductCaches();
  return { id };
};

export const ProductService = {
  getAllProducts,
  getTopSellingProducts,
  getProductByIdOrSlug,
  createProduct,
  updateProduct,
  deleteProduct,
};
