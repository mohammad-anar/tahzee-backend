import { UserRole } from "@prisma/client";
import express, { NextFunction, Request, Response } from "express";
import { Secret } from "jsonwebtoken";
import env from "../../config/env.js";
import auth from "../../middleware/auth.middleware.js";
import { checkBlockedIp } from "../../middleware/ipBlock.middleware.js";
import validateRequest from "../../middleware/validate.middleware.js";
import { jwtHelper } from "../../utils/jwt.js";
import { OrderController } from "./order.controller.js";
import {
  createOrderSchema,
  updateOrderStatusSchema,
} from "./order.validation.js";

const router = express.Router();

const optionalAuth = (req: Request, _res: Response, next: NextFunction) => {
  const tokenWithBearer = req.headers.authorization;
  if (tokenWithBearer?.startsWith("Bearer ")) {
    try {
      const token = tokenWithBearer.split(" ")[1];
      req.user = jwtHelper.verifyToken(token, env.jwt.jwt_secret as Secret);
    } catch {
      // Proceed as guest if token is invalid/expired
    }
  }
  next();
};

// Place order (guest phone auto-account OR logged-in user)
router.post(
  "/",
  optionalAuth,
  checkBlockedIp,
  validateRequest(createOrderSchema),
  OrderController.createOrder,
);

// Customer routes
router.get("/my-orders", auth(), OrderController.getMyOrders);
router.patch("/:id/cancel", auth(), OrderController.cancelMyOrder);

// Admin routes
router.get("/", auth(UserRole.ADMIN), OrderController.getAllOrdersAdmin);
router.patch(
  "/:id/status",
  auth(UserRole.ADMIN),
  validateRequest(updateOrderStatusSchema),
  OrderController.updateOrderStatusAdmin,
);

router.get("/:id", auth(), OrderController.getOrderById);

export const OrderRoutes = router;
export default router;
