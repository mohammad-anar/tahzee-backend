import compression from "compression";
import cors from "cors";
import express, { Application, Request, Response } from "express";
import path from "path";
import env from "./config/env.js";
import routes from "./modules/routes.js";
import { errorHandler, notFoundHandler } from "./middleware/error.middleware.js";
import { slidingWindowRateLimit } from "./middleware/rateLimit.middleware.js";

const app: Application = express();
const allowAllOrigins =
  env.cors_origins.length === 0 || env.cors_origins.includes("*");

app.set("trust proxy", true);

app.use(compression());

app.use(
  cors({
    origin: allowAllOrigins
      ? true
      : (origin, callback) => {
          // Allow non-browser / server-to-server requests with no Origin header
          if (!origin) return callback(null, true);
          const normalized = origin.replace(/\/+$/, "");
          if (env.cors_origins.includes(normalized)) {
            return callback(null, true);
          }
          return callback(null, false);
        },
    credentials: true,
  }),
);

// Parsers
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));

// Static uploads (served at /uploads/... and root for compatibility)
const uploadsDir = path.join(process.cwd(), "uploads");
app.use("/uploads", express.static(uploadsDir, { maxAge: "7d" }));
app.use(express.static(uploadsDir));

// Global Sliding Window Rate Limiting (200 req / 60s per IP)
app.use(
  "/api/v1",
  slidingWindowRateLimit({
    windowSeconds: 60,
    maxRequests: 200,
    keyPrefix: "rl:global",
  }),
);

// API Router
app.use("/api/v1", routes);

// Health check routes
app.get("/api/health", (_req: Request, res: Response) => {
  res.status(200).json({
    status: "ok",
    environment: env.node_env,
    uptime: process.uptime().toFixed(2) + " sec",
    timeStamp: new Date().toISOString(),
  });
});

app.get("/", (_req: Request, res: Response) => {
  res.send({
    message: "Tahzee E-Commerce API Server is running...",
    environment: env.node_env,
    uptime: process.uptime().toFixed(2) + " sec",
    timeStamp: new Date().toISOString(),
  });
});

// Error handling middlewares
app.use(errorHandler);
app.use(notFoundHandler);

export default app;
