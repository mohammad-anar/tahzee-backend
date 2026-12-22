import { StatusCodes } from "http-status-codes";
import prisma from "../../config/prisma.js";
import ApiError from "../../utils/ApiError.js";
import {
  CACHE_KEYS,
  getCache,
  invalidateCache,
  setCache,
} from "../../utils/cache.js";

const getBanners = async (includeInactive = false) => {
  if (!includeInactive) {
    const cached = await getCache(CACHE_KEYS.BANNERS_ACTIVE);
    if (cached) return cached;
  }

  const banners = await prisma.banner.findMany({
    where: includeInactive ? {} : { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
  });

  if (!includeInactive) {
    await setCache(CACHE_KEYS.BANNERS_ACTIVE, banners, 600);
  }
  return banners;
};

const createBanner = async (data: {
  title?: string;
  subtitle?: string;
  image: string;
  link?: string;
  isActive?: boolean;
  sortOrder?: number;
}) => {
  const banner = await prisma.banner.create({
    data: {
      title: data.title || null,
      subtitle: data.subtitle || null,
      image: data.image,
      link: data.link || null,
      isActive: data.isActive ?? true,
      sortOrder: data.sortOrder ?? 0,
    },
  });
  await invalidateCache(CACHE_KEYS.BANNERS_ACTIVE);
  return banner;
};

const updateBanner = async (
  id: string,
  data: {
    title?: string;
    subtitle?: string;
    image?: string;
    link?: string;
    isActive?: boolean;
    sortOrder?: number;
  },
) => {
  const existing = await prisma.banner.findUnique({ where: { id } });
  if (!existing) {
    throw new ApiError(StatusCodes.NOT_FOUND, "Banner not found");
  }

  const updated = await prisma.banner.update({
    where: { id },
    data,
  });
  await invalidateCache(CACHE_KEYS.BANNERS_ACTIVE);
  return updated;
};

const deleteBanner = async (id: string) => {
  const existing = await prisma.banner.findUnique({ where: { id } });
  if (!existing) {
    throw new ApiError(StatusCodes.NOT_FOUND, "Banner not found");
  }
  await prisma.banner.delete({ where: { id } });
  await invalidateCache(CACHE_KEYS.BANNERS_ACTIVE);
  return { id };
};

export const BannerService = {
  getBanners,
  createBanner,
  updateBanner,
  deleteBanner,
};
