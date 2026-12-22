import { OrderStatus, UserRole } from "@prisma/client";
import prisma from "../../config/prisma.js";
import {
  CACHE_KEYS,
  getCache,
  invalidateCache,
  setCache,
} from "../../utils/cache.js";

const getSettings = async () => {
  const cached = await getCache(CACHE_KEYS.SITE_SETTINGS);
  if (cached) return cached;

  let settings = await prisma.siteSetting.findUnique({
    where: { id: "default" },
  });
  if (!settings) {
    settings = await prisma.siteSetting.create({ data: { id: "default" } });
  }
  await setCache(CACHE_KEYS.SITE_SETTINGS, settings, 600);
  return settings;
};

const updateSettings = async (data: {
  insideDhakaCharge?: number;
  outsideDhakaCharge?: number;
}) => {
  const updated = await prisma.siteSetting.upsert({
    where: { id: "default" },
    update: {
      ...(data.insideDhakaCharge !== undefined && {
        insideDhakaCharge: Number(data.insideDhakaCharge),
      }),
      ...(data.outsideDhakaCharge !== undefined && {
        outsideDhakaCharge: Number(data.outsideDhakaCharge),
      }),
    },
    create: {
      id: "default",
      insideDhakaCharge: Number(data.insideDhakaCharge ?? 70),
      outsideDhakaCharge: Number(data.outsideDhakaCharge ?? 130),
    },
  });

  await invalidateCache(CACHE_KEYS.SITE_SETTINGS);
  return updated;
};

const getAdminAnalytics = async () => {
  const [
    totalProducts,
    totalCustomers,
    totalOrders,
    revenueAgg,
    pendingOrders,
    recentOrdersForChart,
    statusGroups,
  ] = await Promise.all([
    prisma.product.count(),
    prisma.user.count({ where: { role: UserRole.CUSTOMER, isDeleted: false } }),
    prisma.order.count(),
    prisma.order.aggregate({
      where: {
        status: { notIn: [OrderStatus.CANCELED, OrderStatus.RETURNED] },
      },
      _sum: { totalAmount: true },
    }),
    prisma.order.findMany({
      where: { status: OrderStatus.PENDING },
      orderBy: { createdAt: "desc" },
      take: 10,
      include: { items: true },
    }),
    prisma.order.findMany({
      where: {
        createdAt: {
          gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
        },
        status: { notIn: [OrderStatus.CANCELED, OrderStatus.RETURNED] },
      },
      select: { createdAt: true, totalAmount: true },
      orderBy: { createdAt: "asc" },
    }),
    prisma.order.groupBy({
      by: ["status"],
      _count: { status: true },
    }),
  ]);

  // Aggregate daily chart data for last 30 days
  const dailyMap = new Map<string, { date: string; revenue: number; orders: number }>();
  for (const o of recentOrdersForChart) {
    const dateKey = o.createdAt.toISOString().slice(0, 10);
    const existing = dailyMap.get(dateKey) || { date: dateKey, revenue: 0, orders: 0 };
    existing.revenue += o.totalAmount;
    existing.orders += 1;
    dailyMap.set(dateKey, existing);
  }

  return {
    stats: {
      totalRevenue: revenueAgg._sum.totalAmount || 0,
      totalOrders,
      totalCustomers,
      totalProducts,
      pendingOrdersCount: pendingOrders.length,
    },
    chartData: Array.from(dailyMap.values()),
    statusBreakdown: statusGroups.map((g) => ({
      status: g.status,
      count: g._count.status,
    })),
    pendingOrders,
  };
};

export const SettingsService = {
  getSettings,
  updateSettings,
  getAdminAnalytics,
};
