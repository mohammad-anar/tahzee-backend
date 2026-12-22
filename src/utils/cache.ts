import redisClient from "../config/redis.js";

export const CACHE_KEYS = {
  CATEGORIES_ALL: "categories:all",
  CATEGORIES_NAV: "categories:nav",
  PRODUCTS_TOP_SELLING: "products:top-selling",
  PRODUCTS_LIST_PREFIX: "products:list:",
  PRODUCT_DETAIL_PREFIX: "products:detail:",
  BANNERS_ACTIVE: "banners:active",
  REVIEWS_HOME: "reviews:home",
  SITE_SETTINGS: "settings:site",
  BLOCKED_IPS: "security:blocked-ips",
} as const;

const isRedisReady = () => redisClient.isOpen && redisClient.isReady;

export async function getCache<T>(key: string): Promise<T | null> {
  if (!isRedisReady()) return null;
  try {
    const raw = await redisClient.get(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export async function setCache(
  key: string,
  data: unknown,
  ttlSeconds = 300,
): Promise<void> {
  if (!isRedisReady()) return;
  try {
    await redisClient.set(key, JSON.stringify(data), { EX: ttlSeconds });
  } catch {
    // Ignore cache write errors so API stays resilient
  }
}

export async function invalidateCache(...keys: string[]): Promise<void> {
  if (!isRedisReady() || keys.length === 0) return;
  try {
    await redisClient.del(keys);
  } catch {
    // Ignore cache invalidation errors
  }
}

export async function invalidateCacheByPattern(pattern: string): Promise<void> {
  if (!isRedisReady()) return;
  try {
    const keys: string[] = [];
    for await (const batch of redisClient.scanIterator({ MATCH: pattern, COUNT: 100 })) {
      if (Array.isArray(batch)) {
        keys.push(...batch);
      } else {
        keys.push(batch);
      }
    }
    if (keys.length > 0) {
      await redisClient.del(keys);
    }
  } catch {
    // Ignore pattern invalidation errors
  }
}
