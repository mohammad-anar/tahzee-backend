import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import ApiError from "../../utils/ApiError.js";
import catchAsync from "../../utils/catchAsync.js";
import sendResponse from "../../utils/sendResponse.js";
import { toUploadPath } from "../../middleware/fileUpload.middleware.js";
import { BannerService } from "./banner.service.js";

const getBanners = catchAsync(async (req: Request, res: Response) => {
  const includeInactive = req.query.includeInactive === "true";
  const result = await BannerService.getBanners(includeInactive);
  sendResponse(res, {
    statusCode: StatusCodes.OK,
    success: true,
    message: "Banners retrieved successfully",
    data: result,
  });
});

const createBanner = catchAsync(async (req: Request, res: Response) => {
  if (!req.file) {
    throw new ApiError(StatusCodes.BAD_REQUEST, "Banner image is required");
  }
  const result = await BannerService.createBanner({
    title: req.body.title,
    subtitle: req.body.subtitle,
    image: toUploadPath(req.file.path),
    link: req.body.link,
    isActive:
      req.body.isActive !== undefined ? req.body.isActive === "true" || req.body.isActive === true : true,
    sortOrder: req.body.sortOrder ? Number(req.body.sortOrder) : 0,
  });
  sendResponse(res, {
    statusCode: StatusCodes.CREATED,
    success: true,
    message: "Banner created successfully",
    data: result,
  });
});

const updateBanner = catchAsync(async (req: Request, res: Response) => {
  const result = await BannerService.updateBanner(req.params.id as string, {
    ...(req.body.title !== undefined && { title: req.body.title }),
    ...(req.body.subtitle !== undefined && { subtitle: req.body.subtitle }),
    ...(req.file && { image: toUploadPath(req.file.path) }),
    ...(req.body.link !== undefined && { link: req.body.link }),
    ...(req.body.isActive !== undefined && {
      isActive: req.body.isActive === "true" || req.body.isActive === true,
    }),
    ...(req.body.sortOrder !== undefined && {
      sortOrder: Number(req.body.sortOrder),
    }),
  });
  sendResponse(res, {
    statusCode: StatusCodes.OK,
    success: true,
    message: "Banner updated successfully",
    data: result,
  });
});

const deleteBanner = catchAsync(async (req: Request, res: Response) => {
  const result = await BannerService.deleteBanner(req.params.id as string);
  sendResponse(res, {
    statusCode: StatusCodes.OK,
    success: true,
    message: "Banner deleted successfully",
    data: result,
  });
});

export const BannerController = {
  getBanners,
  createBanner,
  updateBanner,
  deleteBanner,
};
