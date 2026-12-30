import { createClient } from "redis";
import env from "./env.js";

export const redisClient = createClient({
  url: env.redis_url,
  socket: {
    reconnectStrategy: (retries) => {
      if (retries >= 5) {
        return new Error("Redis max reconnect attempts reached");
      }
      return Math.min(retries * 500, 3000);
    },
  },
});

redisClient.on("error", (err) => {
  const details =
    err?.message || (err as NodeJS.ErrnoException)?.code || String(err);
  console.error("Redis Client Error:", details);
});

export const connectRedis = async () => {
  try {
    if (!redisClient.isOpen) {
      await redisClient.connect();
      console.log("⚡ Redis connected successfully");
    }
  } catch (err: any) {
    const details = err?.message || err?.code || String(err);
    console.error("⚠️ Redis connection failed:", details);
  }
};

export default redisClient;
