import { DeliveryZone, OrderStatus, PaymentMethod } from "@prisma/client";
import { z } from "zod";

export const createOrderSchema = z.object({
  customerName: z.string().min(2, "Name is required"),
  customerPhone: z.string().min(6, "Valid phone number is required"),
  customerEmail: z.string().email().optional().or(z.literal("")),
  shippingAddress: z.string().min(5, "Shipping address is required"),
  deliveryZone: z.nativeEnum(DeliveryZone).default(DeliveryZone.INSIDE_DHAKA),
  paymentMethod: z.nativeEnum(PaymentMethod).default(PaymentMethod.COD),
  note: z.string().optional(),
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        size: z.string().min(1),
        quantity: z.coerce.number().int().min(1),
      }),
    )
    .min(1, "At least one item is required"),
});

export const updateOrderStatusSchema = z.object({
  status: z.nativeEnum(OrderStatus),
});
