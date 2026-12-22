import { NextFunction, Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import prisma from "../config/prisma.js";
import ApiError from "../utils/ApiError.js";
import { CACHE_KEYS, getCache, setCache } from "../utils/cache.js";

export function getClientIp(req: Request): string {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.length > 0) {
    return forwarded.split(",")[0].trim();
  }
  return req.ip || req.socket.remoteAddress || "unknown";
}

export const checkBlockedIp = async (
  req: Request,
  _res: Response,
  next: NextFunction,
) => {
  try {
    const ip = getClientIp(req);
    const deviceInfo = (req.headers["x-device-id"] as string) || "";

    let blockedList = await getCache<
      Array<{ ipAddress: string; deviceInfo: string | null }>
    >(CACHE_KEYS.BLOCKED_IPS);

    if (!blockedList) {
      blockedList = await prisma.blockedIp.findMany({
        where: { isActive: true },
        select: { ipAddress: true, deviceInfo: true },
      });
      await setCache(CACHE_KEYS.BLOCKED_IPS, blockedList, 300);
    }

    const isBlocked = blockedList.some(
      (b) =>
        b.ipAddress === ip ||
        (deviceInfo && b.deviceInfo && b.deviceInfo === deviceInfo),
    );

    if (isBlocked) {
      throw new ApiError(
        StatusCodes.FORBIDDEN,
        "Your IP or device has been blocked from placing orders. Please contact support.",
      );
    }

    next();
  } catch (error) {
    next(error);
  }
};
