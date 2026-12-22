import { UserStatus } from "@prisma/client";
import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import { toUploadPath } from "../../middleware/fileUpload.middleware.js";
import catchAsync from "../../utils/catchAsync.js";
import sendResponse from "../../utils/sendResponse.js";
import { UserService } from "./user.service.js";

const getUserDashboardStats = catchAsync(
  async (req: Request, res: Response) => {
    const result = await UserService.getUserDashboardStats(req.user.id);
    sendResponse(res, {
      statusCode: StatusCodes.OK,
      success: true,
      message: "Dashboard stats retrieved successfully",
      data: result,
    });
  },
);

const updateMyProfile = catchAsync(async (req: Request, res: Response) => {
  const result = await UserService.updateMyProfile(req.user.id, {
    ...req.body,
    ...(req.file && { profileImage: toUploadPath(req.file.path) }),
  });
  sendResponse(res, {
    statusCode: StatusCodes.OK,
    success: true,
    message: "Profile updated successfully",
    data: result,
  });
});

const getMyAddresses = catchAsync(async (req: Request, res: Response) => {
  const result = await UserService.getMyAddresses(req.user.id);
  sendResponse(res, {
    statusCode: StatusCodes.OK,
    success: true,
    message: "Addresses retrieved successfully",
    data: result,
  });
});

const createAddress = catchAsync(async (req: Request, res: Response) => {
  const result = await UserService.createAddress(req.user.id, req.body);
  sendResponse(res, {
    statusCode: StatusCodes.CREATED,
    success: true,
    message: "Address saved successfully",
    data: result,
  });
});

const updateAddress = catchAsync(async (req: Request, res: Response) => {
  const result = await UserService.updateAddress(
    req.user.id,
    req.params.id as string,
    req.body,
  );
  sendResponse(res, {
    statusCode: StatusCodes.OK,
    success: true,
    message: "Address updated successfully",
    data: result,
  });
});

const deleteAddress = catchAsync(async (req: Request, res: Response) => {
  const result = await UserService.deleteAddress(
    req.user.id,
    req.params.id as string,
  );
  sendResponse(res, {
    statusCode: StatusCodes.OK,
    success: true,
    message: "Address deleted successfully",
    data: result,
  });
});

const getMyWishlist = catchAsync(async (req: Request, res: Response) => {
  const result = await UserService.getMyWishlist(req.user.id);
  sendResponse(res, {
    statusCode: StatusCodes.OK,
    success: true,
    message: "Wishlist retrieved successfully",
    data: result,
  });
});

const toggleWishlist = catchAsync(async (req: Request, res: Response) => {
  const result = await UserService.toggleWishlist(
    req.user.id,
    req.body.productId,
  );
  sendResponse(res, {
    statusCode: StatusCodes.OK,
    success: true,
    message: result.added ? "Added to wishlist" : "Removed from wishlist",
    data: result,
  });
});

const getAllCustomersAdmin = catchAsync(
  async (req: Request, res: Response) => {
    const result = await UserService.getAllCustomersAdmin(
      req.query.search as string | undefined,
    );
    sendResponse(res, {
      statusCode: StatusCodes.OK,
      success: true,
      message: "Customers retrieved successfully",
      data: result,
    });
  },
);

const updateCustomerStatusAdmin = catchAsync(
  async (req: Request, res: Response) => {
    const result = await UserService.updateCustomerStatusAdmin(
      req.params.id as string,
      req.body.status as UserStatus,
    );
    sendResponse(res, {
      statusCode: StatusCodes.OK,
      success: true,
      message: "Customer status updated successfully",
      data: result,
    });
  },
);

const deleteCustomerAdmin = catchAsync(async (req: Request, res: Response) => {
  const result = await UserService.deleteCustomerAdmin(
    req.params.id as string,
  );
  sendResponse(res, {
    statusCode: StatusCodes.OK,
    success: true,
    message: "Customer deleted successfully",
    data: result,
  });
});

const changeCustomerPasswordAdmin = catchAsync(
  async (req: Request, res: Response) => {
    const result = await UserService.changeCustomerPasswordAdmin(
      req.params.id as string,
      req.body.newPassword,
    );
    sendResponse(res, {
      statusCode: StatusCodes.OK,
      success: true,
      message: "Customer password updated successfully",
      data: result,
    });
  },
);

const getBlockedIpsAdmin = catchAsync(async (_req: Request, res: Response) => {
  const result = await UserService.getBlockedIpsAdmin();
  sendResponse(res, {
    statusCode: StatusCodes.OK,
    success: true,
    message: "Blocked IPs retrieved successfully",
    data: result,
  });
});

const blockIpAdmin = catchAsync(async (req: Request, res: Response) => {
  const result = await UserService.blockIpAdmin(req.body);
  sendResponse(res, {
    statusCode: StatusCodes.CREATED,
    success: true,
    message: "IP / Device blocked successfully",
    data: result,
  });
});

const unblockIpAdmin = catchAsync(async (req: Request, res: Response) => {
  const result = await UserService.unblockIpAdmin(req.params.id as string);
  sendResponse(res, {
    statusCode: StatusCodes.OK,
    success: true,
    message: "IP / Device unblocked successfully",
    data: result,
  });
});

export const UserController = {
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
