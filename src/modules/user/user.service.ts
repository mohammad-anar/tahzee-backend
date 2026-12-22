import { DeliveryZone, OrderStatus, UserRole, UserStatus } from "@prisma/client";
import bcrypt from "bcryptjs";
import { StatusCodes } from "http-status-codes";
import env from "../../config/env.js";
import prisma from "../../config/prisma.js";
import ApiError from "../../utils/ApiError.js";
import { CACHE_KEYS, invalidateCache } from "../../utils/cache.js";

const getUserDashboardStats = async (userId: string) => {
  const [orders, totalExpenseAgg] = await Promise.all([
    prisma.order.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      include: {
        items: {
          include: {
            product: { select: { id: true, slug: true, primaryImage1: true } },
          },
        },
      },
    }),
    prisma.order.aggregate({
      where: {
        userId,
        status: { notIn: [OrderStatus.CANCELED, OrderStatus.RETURNED] },
      },
      _sum: { totalAmount: true },
    }),
  ]);

  const runningStatuses: OrderStatus[] = [
    OrderStatus.PENDING,
    OrderStatus.CONFIRMED,
    OrderStatus.HOLD,
    OrderStatus.SHIPPED,
    OrderStatus.SCHEDULED,
  ];
  const runningOrders = orders.filter((o) => runningStatuses.includes(o.status));

  return {
    totalOrders: orders.length,
    runningOrdersCount: runningOrders.length,
    totalExpense: totalExpenseAgg._sum.totalAmount || 0,
    runningOrders,
  };
};

const updateMyProfile = async (
  userId: string,
  data: {
    firstName?: string;
    lastName?: string;
    phone?: string;
    email?: string;
    profileImage?: string;
  },
) => {
  if (data.email) {
    const conflict = await prisma.user.findFirst({
      where: { email: data.email, NOT: { id: userId } },
    });
    if (conflict) throw new ApiError(StatusCodes.CONFLICT, "Email already in use");
  }
  if (data.phone) {
    const conflict = await prisma.user.findFirst({
      where: { phone: data.phone, NOT: { id: userId } },
    });
    if (conflict) throw new ApiError(StatusCodes.CONFLICT, "Phone already in use");
  }

  return prisma.user.update({
    where: { id: userId },
    data,
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      phone: true,
      profileImage: true,
      role: true,
      status: true,
    },
  });
};

// Addresses
const getMyAddresses = async (userId: string) => {
  return prisma.address.findMany({
    where: { userId },
    orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
  });
};

const createAddress = async (
  userId: string,
  data: {
    label?: string;
    fullName: string;
    phone: string;
    address: string;
    city?: string;
    deliveryZone?: DeliveryZone;
    isDefault?: boolean;
  },
) => {
  if (data.isDefault) {
    await prisma.address.updateMany({
      where: { userId },
      data: { isDefault: false },
    });
  }
  return prisma.address.create({
    data: {
      userId,
      label: data.label || "Home",
      fullName: data.fullName,
      phone: data.phone,
      address: data.address,
      city: data.city || null,
      deliveryZone: data.deliveryZone || DeliveryZone.INSIDE_DHAKA,
      isDefault: data.isDefault ?? false,
    },
  });
};

const updateAddress = async (
  userId: string,
  addressId: string,
  data: {
    label?: string;
    fullName?: string;
    phone?: string;
    address?: string;
    city?: string;
    deliveryZone?: DeliveryZone;
    isDefault?: boolean;
  },
) => {
  const existing = await prisma.address.findUnique({ where: { id: addressId } });
  if (!existing || existing.userId !== userId) {
    throw new ApiError(StatusCodes.NOT_FOUND, "Address not found");
  }
  if (data.isDefault) {
    await prisma.address.updateMany({
      where: { userId },
      data: { isDefault: false },
    });
  }
  return prisma.address.update({ where: { id: addressId }, data });
};

const deleteAddress = async (userId: string, addressId: string) => {
  const existing = await prisma.address.findUnique({ where: { id: addressId } });
  if (!existing || existing.userId !== userId) {
    throw new ApiError(StatusCodes.NOT_FOUND, "Address not found");
  }
  await prisma.address.delete({ where: { id: addressId } });
  return { id: addressId };
};

// Wishlist
const getMyWishlist = async (userId: string) => {
  return prisma.wishlist.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    include: {
      product: {
        include: {
          category: { select: { id: true, name: true, slug: true } },
          sizes: true,
        },
      },
    },
  });
};

const toggleWishlist = async (userId: string, productId: string) => {
  const existing = await prisma.wishlist.findUnique({
    where: { userId_productId: { userId, productId } },
  });

  if (existing) {
    await prisma.wishlist.delete({ where: { id: existing.id } });
    return { added: false, productId };
  }

  await prisma.wishlist.create({ data: { userId, productId } });
  return { added: true, productId };
};

// Admin Customer Management
const getAllCustomersAdmin = async (search?: string) => {
  return prisma.user.findMany({
    where: {
      role: UserRole.CUSTOMER,
      isDeleted: false,
      ...(search
        ? {
            OR: [
              { firstName: { contains: search, mode: "insensitive" } },
              { lastName: { contains: search, mode: "insensitive" } },
              { email: { contains: search, mode: "insensitive" } },
              { phone: { contains: search, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      phone: true,
      status: true,
      isDemoAccount: true,
      createdAt: true,
      _count: { select: { orders: true } },
    },
  });
};

const updateCustomerStatusAdmin = async (
  customerId: string,
  status: UserStatus,
) => {
  const user = await prisma.user.findUnique({ where: { id: customerId } });
  if (!user || user.role === UserRole.ADMIN) {
    throw new ApiError(StatusCodes.NOT_FOUND, "Customer not found");
  }
  return prisma.user.update({
    where: { id: customerId },
    data: { status },
    select: { id: true, status: true },
  });
};

const deleteCustomerAdmin = async (customerId: string) => {
  const user = await prisma.user.findUnique({ where: { id: customerId } });
  if (!user || user.role === UserRole.ADMIN) {
    throw new ApiError(StatusCodes.NOT_FOUND, "Customer not found");
  }
  await prisma.user.update({
    where: { id: customerId },
    data: { isDeleted: true, status: UserStatus.BLOCKED },
  });
  return { id: customerId };
};

const changeCustomerPasswordAdmin = async (
  customerId: string,
  newPassword: string,
) => {
  const user = await prisma.user.findUnique({ where: { id: customerId } });
  if (!user || user.role === UserRole.ADMIN) {
    throw new ApiError(StatusCodes.NOT_FOUND, "Customer not found");
  }
  const passwordHash = await bcrypt.hash(
    newPassword,
    env.bcrypt_salt_round || 10,
  );
  await prisma.user.update({
    where: { id: customerId },
    data: { passwordHash, needPasswordChange: false },
  });
  return { message: "Customer password updated successfully" };
};

// Blocked IPs / Devices
const getBlockedIpsAdmin = async () => {
  return prisma.blockedIp.findMany({ orderBy: { createdAt: "desc" } });
};

const blockIpAdmin = async (data: {
  ipAddress: string;
  deviceInfo?: string;
  reason?: string;
}) => {
  const record = await prisma.blockedIp.upsert({
    where: { ipAddress: data.ipAddress },
    update: {
      isActive: true,
      deviceInfo: data.deviceInfo || null,
      reason: data.reason || null,
    },
    create: {
      ipAddress: data.ipAddress,
      deviceInfo: data.deviceInfo || null,
      reason: data.reason || null,
      isActive: true,
    },
  });
  await invalidateCache(CACHE_KEYS.BLOCKED_IPS);
  return record;
};

const unblockIpAdmin = async (id: string) => {
  await prisma.blockedIp.delete({ where: { id } });
  await invalidateCache(CACHE_KEYS.BLOCKED_IPS);
  return { id };
};

export const UserService = {
  getUserDashboardStats,
  updateMyProfile,
  getMyAddresses,
  createAddress,
  updateAddress,
  deleteAddress,
  getMyWishlist,
  toggleWishlist,
  getAllCustomersAdmin,
  updateCustomerStatusAdmin,
  deleteCustomerAdmin,
  changeCustomerPasswordAdmin,
  getBlockedIpsAdmin,
  blockIpAdmin,
  unblockIpAdmin,
};
