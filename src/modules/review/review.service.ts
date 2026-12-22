import { OrderStatus } from "@prisma/client";
import { StatusCodes } from "http-status-codes";
import prisma from "../../config/prisma.js";
import ApiError from "../../utils/ApiError.js";
import {
  CACHE_KEYS,
  getCache,
  invalidateCache,
  setCache,
} from "../../utils/cache.js";
import { invalidateProductCaches } from "../product/product.service.js";

const createReview = async (
  userId: string,
  payload: {
    productId: string;
    orderId?: string;
    rating: number;
    comment: string;
  },
) => {
  // Check user has ordered this product (non-canceled, non-returned)
  const validOrder = await prisma.order.findFirst({
    where: {
      userId,
      ...(payload.orderId ? { id: payload.orderId } : {}),
      status: {
        notIn: [OrderStatus.CANCELED, OrderStatus.RETURNED],
      },
      items: {
        some: { productId: payload.productId },
      },
    },
  });

  if (!validOrder) {
    throw new ApiError(
      StatusCodes.FORBIDDEN,
      "You can only review products you have ordered.",
    );
  }

  const existing = await prisma.review.findUnique({
    where: {
      userId_productId: { userId, productId: payload.productId },
    },
  });

  if (existing) {
    throw new ApiError(
      StatusCodes.CONFLICT,
      "You have already reviewed this product.",
    );
  }

  const review = await prisma.review.create({
    data: {
      userId,
      productId: payload.productId,
      orderId: validOrder.id,
      rating: Math.min(5, Math.max(1, Number(payload.rating))),
      comment: payload.comment,
    },
    include: {
      user: {
        select: { id: true, firstName: true, lastName: true, profileImage: true },
      },
    },
  });

  await invalidateProductCaches(payload.productId);
  await invalidateCache(CACHE_KEYS.REVIEWS_HOME);
  return review;
};

const getProductReviews = async (productId: string) => {
  return prisma.review.findMany({
    where: { productId },
    orderBy: { createdAt: "desc" },
    include: {
      user: {
        select: { id: true, firstName: true, lastName: true, profileImage: true },
      },
    },
  });
};

const getHomeReviews = async () => {
  const cached = await getCache(CACHE_KEYS.REVIEWS_HOME);
  if (cached) return cached;

  const reviews = await prisma.review.findMany({
    where: { showOnHome: true },
    orderBy: { createdAt: "desc" },
    include: {
      user: {
        select: { id: true, firstName: true, lastName: true, profileImage: true },
      },
      product: { select: { id: true, title: true, slug: true } },
    },
  });

  await setCache(CACHE_KEYS.REVIEWS_HOME, reviews, 600);
  return reviews;
};

const getAllReviewsAdmin = async () => {
  return prisma.review.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      user: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          phone: true,
        },
      },
      product: {
        select: { id: true, title: true, slug: true, primaryImage1: true },
      },
    },
  });
};

const toggleHomeVisibility = async (id: string, showOnHome: boolean) => {
  const existing = await prisma.review.findUnique({ where: { id } });
  if (!existing) {
    throw new ApiError(StatusCodes.NOT_FOUND, "Review not found");
  }

  const updated = await prisma.review.update({
    where: { id },
    data: { showOnHome },
  });

  await invalidateCache(CACHE_KEYS.REVIEWS_HOME);
  return updated;
};

const deleteReview = async (id: string) => {
  const existing = await prisma.review.findUnique({ where: { id } });
  if (!existing) {
    throw new ApiError(StatusCodes.NOT_FOUND, "Review not found");
  }
  await prisma.review.delete({ where: { id } });
  await invalidateProductCaches(existing.productId);
  await invalidateCache(CACHE_KEYS.REVIEWS_HOME);
  return { id };
};

export const ReviewService = {
  createReview,
  getProductReviews,
  getHomeReviews,
  getAllReviewsAdmin,
  toggleHomeVisibility,
  deleteReview,
};
