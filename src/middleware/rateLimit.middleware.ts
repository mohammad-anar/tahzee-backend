import { NextFunction, Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import redisClient from "../config/redis.js";
import ApiError from "../utils/ApiError.js";

interface SlidingWindowOptions {
  windowSeconds: number;
  maxRequests: number;
  keyPrefix?: string;
  message?: string;
}

/**
 * Redis-backed Sliding Window Rate Limiter using Sorted Sets (ZSET).
 * Falls back gracefully (allows request) if Redis is unavailable.
 */
export const slidingWindowRateLimit = ({
  windowSeconds,
  maxRequests,
  keyPrefix = "rl",
  message = "Too many requests, please try again later.",
}: SlidingWindowOptions) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    if (!redisClient.isOpen || !redisClient.isReady) {
      return next();
    }

    try {
      const ip =
        (req.headers["x-forwarded-for"] as string)?.split(",")[0]?.trim() ||
        req.ip ||
        req.socket.remoteAddress ||
        "unknown";

      const key = `${keyPrefix}:${ip}`;
      const now = Date.now();
      const windowStart = now - windowSeconds * 1000;
      const member = `${now}-${Math.random().toString(36).slice(2, 8)}`;

      const multi = redisClient.multi();
      multi.zRemRangeByScore(key, 0, windowStart);
      multi.zAdd(key, { score: now, value: member });
      multi.zCard(key);
      multi.expire(key, windowSeconds);

      const results = await multi.exec();
      const currentCount = Number(results?.[2] ?? 0);

      res.setHeader("X-RateLimit-Limit", String(maxRequests));
      res.setHeader(
        "X-RateLimit-Remaining",
        String(Math.max(0, maxRequests - currentCount)),
      );

      if (currentCount > maxRequests) {
        throw new ApiError(StatusCodes.TOO_MANY_REQUESTS, message);
      }

      next();
    } catch (error) {
      next(error);
    }
  };
};
