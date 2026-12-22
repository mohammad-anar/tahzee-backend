import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import catchAsync from "../../utils/catchAsync.js";
import sendResponse from "../../utils/sendResponse.js";
import { SettingsService } from "./settings.service.js";

const getSettings = catchAsync(async (_req: Request, res: Response) => {
  const result = await SettingsService.getSettings();
  sendResponse(res, {
    statusCode: StatusCodes.OK,
    success: true,
    message: "Settings retrieved successfully",
    data: result,
  });
});

const updateSettings = catchAsync(async (req: Request, res: Response) => {
  const result = await SettingsService.updateSettings(req.body);
  sendResponse(res, {
    statusCode: StatusCodes.OK,
    success: true,
    message: "Settings updated successfully",
    data: result,
  });
});

const getAdminAnalytics = catchAsync(async (_req: Request, res: Response) => {
  const result = await SettingsService.getAdminAnalytics();
  sendResponse(res, {
    statusCode: StatusCodes.OK,
    success: true,
    message: "Analytics retrieved successfully",
    data: result,
  });
});

export const SettingsController = {
  getSettings,
  updateSettings,
  getAdminAnalytics,
};
