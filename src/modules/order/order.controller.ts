import { OrderStatus, UserRole } from "@prisma/client";
import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import { getClientIp } from "../../middleware/ipBlock.middleware.js";
import catchAsync from "../../utils/catchAsync.js";
import sendResponse from "../../utils/sendResponse.js";
import { OrderService } from "./order.service.js";

const createOrder = catchAsync(async (req: Request, res: Response) => {
  const result = await OrderService.createOrder(req.body, {
    userId: req.user?.id,
    ipAddress: getClientIp(req),
    deviceFingerprint: (req.headers["x-device-id"] as string) || undefined,
  });

  sendResponse(res, {
    statusCode: StatusCodes.CREATED,
    success: true,
    message: "Order placed successfully",
    data: result,
  });
});

const getMyOrders = catchAsync(async (req: Request, res: Response) => {
  const result = await OrderService.getMyOrders(req.user.id);
  sendResponse(res, {
    statusCode: StatusCodes.OK,
    success: true,
    message: "My orders retrieved successfully",
    data: result,
  });
});

const getOrderById = catchAsync(async (req: Request, res: Response) => {
  const result = await OrderService.getOrderById(
    req.params.id as string,
    req.user.id,
    req.user.role as UserRole,
  );
  sendResponse(res, {
    statusCode: StatusCodes.OK,
    success: true,
    message: "Order retrieved successfully",
    data: result,
  });
});

const cancelMyOrder = catchAsync(async (req: Request, res: Response) => {
  const result = await OrderService.cancelMyOrder(
    req.params.id as string,
    req.user.id,
  );
  sendResponse(res, {
    statusCode: StatusCodes.OK,
    success: true,
    message: "Order canceled successfully",
    data: result,
  });
});

const getAllOrdersAdmin = catchAsync(async (req: Request, res: Response) => {
  const result = await OrderService.getAllOrdersAdmin({
    page: req.query.page ? Number(req.query.page) : 1,
    limit: req.query.limit ? Number(req.query.limit) : 10,
    search: req.query.search as string | undefined,
    status: req.query.status as OrderStatus | undefined,
    startDate: req.query.startDate as string | undefined,
    endDate: req.query.endDate as string | undefined,
  });

  sendResponse(res, {
    statusCode: StatusCodes.OK,
    success: true,
    message: "Orders retrieved successfully",
    pagination: {
      page: result.meta.page,
      limit: result.meta.limit,
      total: result.meta.total,
      totalPage: result.meta.totalPages,
    },
    data: result.data,
  });
});

const updateOrderStatusAdmin = catchAsync(
  async (req: Request, res: Response) => {
    const result = await OrderService.updateOrderStatusAdmin(
      req.params.id as string,
      req.body.status as OrderStatus,
    );
    sendResponse(res, {
      statusCode: StatusCodes.OK,
      success: true,
      message: "Order status updated successfully",
      data: result,
    });
  },
);

export const OrderController = {
  createOrder,
  getMyOrders,
  getOrderById,
  cancelMyOrder,
  getAllOrdersAdmin,
  updateOrderStatusAdmin,
};
