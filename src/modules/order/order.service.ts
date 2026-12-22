import {
  DeliveryZone,
  OrderStatus,
  PaymentMethod,
  Prisma,
  UserRole,
  UserStatus,
} from "@prisma/client";
import bcrypt from "bcryptjs";
import { StatusCodes } from "http-status-codes";
import env from "../../config/env.js";
import prisma from "../../config/prisma.js";
import redisClient from "../../config/redis.js";
import ApiError from "../../utils/ApiError.js";
import { CACHE_KEYS, getCache, setCache } from "../../utils/cache.js";
import { emitNewOrderNotification } from "../../config/socket.js";
import { AuthServices } from "../auth/auth.service.js";
import { invalidateProductCaches } from "../product/product.service.js";

const ONE_HOUR_SECONDS = 3600;

async function getSiteSettingsData() {
  const cached = await getCache<{
    insideDhakaCharge: number;
    outsideDhakaCharge: number;
    codEnabled: boolean;
    bkashEnabled: boolean;
    nagadEnabled: boolean;
  }>(CACHE_KEYS.SITE_SETTINGS);
  if (cached) return cached;

  let settings = await prisma.siteSetting.findUnique({
    where: { id: "default" },
  });
  if (!settings) {
    settings = await prisma.siteSetting.create({ data: { id: "default" } });
  }
  await setCache(CACHE_KEYS.SITE_SETTINGS, settings, 600);
  return settings;
}

const createOrder = async (
  payload: {
    customerName: string;
    customerPhone: string;
    customerEmail?: string;
    shippingAddress: string;
    deliveryZone: DeliveryZone;
    paymentMethod: PaymentMethod;
    note?: string;
    items: Array<{ productId: string; size: string; quantity: number }>;
  },
  context: {
    userId?: string;
    ipAddress: string;
    deviceFingerprint?: string;
  },
) => {
  if (payload.paymentMethod !== PaymentMethod.COD) {
    throw new ApiError(
      StatusCodes.BAD_REQUEST,
      "Only Cash on Delivery (COD) is currently enabled. bKash and Nagad are disabled.",
    );
  }

  // 1-hour order cooldown check via Redis + DB fallback
  const phoneKey = `order:cooldown:phone:${payload.customerPhone}`;
  const ipKey = `order:cooldown:ip:${context.ipAddress}`;

  if (redisClient.isOpen && redisClient.isReady) {
    const [phoneCool, ipCool] = await Promise.all([
      redisClient.get(phoneKey),
      redisClient.get(ipKey),
    ]);
    if (phoneCool || ipCool) {
      throw new ApiError(
        StatusCodes.TOO_MANY_REQUESTS,
        "You can only place one order per hour. Please try again later.",
      );
    }
  }

  // Resolve or create user (demo account for phone checkout)
  let user = context.userId
    ? await prisma.user.findUnique({ where: { id: context.userId } })
    : await prisma.user.findUnique({
        where: { phone: payload.customerPhone },
      });

  let issuedTokens: { accessToken: string; refreshToken: string } | null =
    null;

  if (user) {
    if (user.isDeleted || user.status !== UserStatus.ACTIVE) {
      throw new ApiError(
        StatusCodes.FORBIDDEN,
        "Your account is blocked or inactive. You cannot place orders.",
      );
    }
    if (
      user.lastOrderAt &&
      Date.now() - new Date(user.lastOrderAt).getTime() < ONE_HOUR_SECONDS * 1000
    ) {
      throw new ApiError(
        StatusCodes.TOO_MANY_REQUESTS,
        "You can only place one order per hour. Please try again later.",
      );
    }
  } else {
    const randomPass = Math.random().toString(36).slice(-10);
    const passwordHash = await bcrypt.hash(
      randomPass,
      env.bcrypt_salt_round || 10,
    );
    const nameParts = payload.customerName.trim().split(" ");
    user = await prisma.user.create({
      data: {
        firstName: nameParts[0] || "Customer",
        lastName: nameParts.slice(1).join(" ") || null,
        phone: payload.customerPhone,
        email: payload.customerEmail || null,
        passwordHash,
        role: UserRole.CUSTOMER,
        isDemoAccount: true,
        needPasswordChange: true,
        status: UserStatus.ACTIVE,
      },
    });
  }

  if (!context.userId) {
    issuedTokens = AuthServices.buildTokens(user);
  }

  const settings = await getSiteSettingsData();
  const deliveryCharge =
    payload.deliveryZone === DeliveryZone.INSIDE_DHAKA
      ? settings.insideDhakaCharge
      : settings.outsideDhakaCharge;

  const orderNumber = `THZ-${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`;

  const order = await prisma.$transaction(async (tx) => {
    let subtotal = 0;
    const orderItemsData: Array<{
      productId: string;
      title: string;
      size: string;
      quantity: number;
      unitPrice: number;
      totalPrice: number;
    }> = [];

    for (const item of payload.items) {
      const product = await tx.product.findUnique({
        where: { id: item.productId },
        include: { sizes: true },
      });

      if (!product || !product.isActive) {
        throw new ApiError(
          StatusCodes.NOT_FOUND,
          "One of the selected products is no longer available.",
        );
      }

      const sizeRecord = product.sizes.find(
        (s) => s.size.toLowerCase() === item.size.toLowerCase(),
      );

      if (!sizeRecord || sizeRecord.isSoldOut || sizeRecord.stock < item.quantity) {
        throw new ApiError(
          StatusCodes.BAD_REQUEST,
          `Size "${item.size}" for "${product.title}" is sold out or has insufficient stock.`,
        );
      }

      const newStock = sizeRecord.stock - item.quantity;
      await tx.productSize.update({
        where: { id: sizeRecord.id },
        data: {
          stock: newStock,
          isSoldOut: newStock <= 0,
        },
      });

      await tx.product.update({
        where: { id: product.id },
        data: { soldCount: { increment: item.quantity } },
      });

      const unitPrice = product.discountPrice ?? product.price;
      const totalPrice = unitPrice * item.quantity;
      subtotal += totalPrice;

      orderItemsData.push({
        productId: product.id,
        title: product.title,
        size: sizeRecord.size,
        quantity: item.quantity,
        unitPrice,
        totalPrice,
      });
    }

    const totalAmount = subtotal + deliveryCharge;

    const createdOrder = await tx.order.create({
      data: {
        orderNumber,
        userId: user!.id,
        customerName: payload.customerName,
        customerPhone: payload.customerPhone,
        customerEmail: payload.customerEmail || user!.email || null,
        shippingAddress: payload.shippingAddress,
        deliveryZone: payload.deliveryZone,
        deliveryCharge,
        subtotal,
        totalAmount,
        status: OrderStatus.PENDING,
        paymentMethod: PaymentMethod.COD,
        ipAddress: context.ipAddress,
        deviceFingerprint: context.deviceFingerprint || null,
        note: payload.note || null,
        items: {
          create: orderItemsData,
        },
      },
      include: { items: true },
    });

    await tx.user.update({
      where: { id: user!.id },
      data: { lastOrderAt: new Date() },
    });

    return createdOrder;
  });

  // Set 1-hour cooldown in Redis
  if (redisClient.isOpen && redisClient.isReady) {
    await Promise.all([
      redisClient.set(phoneKey, "1", { EX: ONE_HOUR_SECONDS }),
      redisClient.set(ipKey, "1", { EX: ONE_HOUR_SECONDS }),
    ]);
  }

  await invalidateProductCaches();

  // Notify connected Admin dashboards in real time via Socket.io
  emitNewOrderNotification({
    id: order.id,
    orderNumber: order.orderNumber,
    customerName: order.customerName,
    customerPhone: order.customerPhone,
    totalAmount: order.totalAmount,
    createdAt: order.createdAt,
  });

  return {
    order,
    ...(issuedTokens && {
      auth: {
        ...issuedTokens,
        user: {
          id: user.id,
          firstName: user.firstName,
          lastName: user.lastName,
          email: user.email,
          phone: user.phone,
          role: user.role,
          isDemoAccount: user.isDemoAccount,
        },
      },
    }),
  };
};

const getMyOrders = async (userId: string) => {
  return prisma.order.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    include: {
      items: {
        include: {
          product: {
            select: { id: true, slug: true, primaryImage1: true },
          },
        },
      },
    },
  });
};

const getOrderById = async (orderId: string, userId: string, role: UserRole) => {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      items: {
        include: {
          product: {
            select: { id: true, slug: true, primaryImage1: true },
          },
        },
      },
      user: {
        select: { id: true, firstName: true, lastName: true, email: true, phone: true },
      },
    },
  });

  if (!order) {
    throw new ApiError(StatusCodes.NOT_FOUND, "Order not found");
  }

  if (role !== UserRole.ADMIN && order.userId !== userId) {
    throw new ApiError(StatusCodes.FORBIDDEN, "Access denied");
  }

  return order;
};

const cancelMyOrder = async (orderId: string, userId: string) => {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { items: true },
  });

  if (!order) {
    throw new ApiError(StatusCodes.NOT_FOUND, "Order not found");
  }
  if (order.userId !== userId) {
    throw new ApiError(StatusCodes.FORBIDDEN, "Access denied");
  }
  if (order.status !== OrderStatus.PENDING) {
    throw new ApiError(
      StatusCodes.BAD_REQUEST,
      "Only pending orders can be canceled",
    );
  }

  const updated = await prisma.$transaction(async (tx) => {
    for (const item of order.items) {
      await tx.productSize.updateMany({
        where: { productId: item.productId, size: item.size },
        data: {
          stock: { increment: item.quantity },
          isSoldOut: false,
        },
      });
      await tx.product.update({
        where: { id: item.productId },
        data: { soldCount: { decrement: item.quantity } },
      });
    }

    return tx.order.update({
      where: { id: orderId },
      data: { status: OrderStatus.CANCELED },
      include: { items: true },
    });
  });

  await invalidateProductCaches();
  return updated;
};

const getAllOrdersAdmin = async (query: {
  page?: number;
  limit?: number;
  search?: string;
  status?: OrderStatus;
  startDate?: string;
  endDate?: string;
}) => {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(query.limit) || 10));
  const skip = (page - 1) * limit;

  const where: Prisma.OrderWhereInput = {
    ...(query.status ? { status: query.status } : {}),
    ...(query.search
      ? {
          OR: [
            { customerName: { contains: query.search, mode: "insensitive" } },
            { customerEmail: { contains: query.search, mode: "insensitive" } },
            { customerPhone: { contains: query.search, mode: "insensitive" } },
            { orderNumber: { contains: query.search, mode: "insensitive" } },
          ],
        }
      : {}),
    ...(query.startDate || query.endDate
      ? {
          createdAt: {
            ...(query.startDate ? { gte: new Date(query.startDate) } : {}),
            ...(query.endDate
              ? {
                  lte: new Date(
                    new Date(query.endDate).setHours(23, 59, 59, 999),
                  ),
                }
              : {}),
          },
        }
      : {}),
  };

  const [orders, total] = await Promise.all([
    prisma.order.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: "desc" },
      include: {
        items: true,
        user: {
          select: { id: true, firstName: true, lastName: true, email: true, phone: true },
        },
      },
    }),
    prisma.order.count({ where }),
  ]);

  return {
    data: orders,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
};

const updateOrderStatusAdmin = async (orderId: string, status: OrderStatus) => {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { items: true },
  });

  if (!order) {
    throw new ApiError(StatusCodes.NOT_FOUND, "Order not found");
  }

  const wasInactive =
    order.status === OrderStatus.CANCELED ||
    order.status === OrderStatus.RETURNED;
  const willBeInactive =
    status === OrderStatus.CANCELED || status === OrderStatus.RETURNED;

  const updated = await prisma.$transaction(async (tx) => {
    if (!wasInactive && willBeInactive) {
      for (const item of order.items) {
        await tx.productSize.updateMany({
          where: { productId: item.productId, size: item.size },
          data: { stock: { increment: item.quantity }, isSoldOut: false },
        });
        await tx.product.update({
          where: { id: item.productId },
          data: { soldCount: { decrement: item.quantity } },
        });
      }
    }

    return tx.order.update({
      where: { id: orderId },
      data: { status },
      include: { items: true },
    });
  });

  await invalidateProductCaches();
  return updated;
};

export const OrderService = {
  createOrder,
  getMyOrders,
  getOrderById,
  cancelMyOrder,
  getAllOrdersAdmin,
  updateOrderStatusAdmin,
};
