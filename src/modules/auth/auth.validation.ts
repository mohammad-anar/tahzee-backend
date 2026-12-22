import { z } from "zod";
import { UserRole } from "@prisma/client";

const registerZodSchema = z
  .object({
    firstName: z.string().optional(),
    lastName: z.string().optional(),
    email: z.string().email("Valid email is required").optional(),
    phone: z.string().min(6, "Valid phone number is required").optional(),
    password: z.string().min(6, "Password must be at least 6 characters"),
    role: z.nativeEnum(UserRole).optional(),
  })
  .refine((data) => data.email || data.phone, {
    message: "Either email or phone is required",
  });

const loginZodSchema = z
  .object({
    email: z.string().optional(),
    phone: z.string().optional(),
    identifier: z.string().optional(),
    password: z.string().min(1, "Password is required"),
  })
  .refine((data) => data.identifier || data.email || data.phone, {
    message: "Email or phone is required",
  });

const changePasswordZodSchema = z.object({
  oldPassword: z.string().min(1, "Old password is required"),
  newPassword: z.string().min(6, "New password must be at least 6 characters"),
});

const forgotPasswordZodSchema = z.object({
  email: z.string().email("Valid email is required"),
});

const resetPasswordZodSchema = z.object({
  token: z.string().min(1, "Reset token is required"),
  newPassword: z.string().min(6, "New password must be at least 6 characters"),
});

const refreshTokenZodSchema = z.object({
  refreshToken: z.string().min(1, "Refresh token is required"),
});

export const AuthValidation = {
  registerZodSchema,
  loginZodSchema,
  changePasswordZodSchema,
  forgotPasswordZodSchema,
  resetPasswordZodSchema,
  refreshTokenZodSchema,
};
