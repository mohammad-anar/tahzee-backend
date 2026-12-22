import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import catchAsync from "../../utils/catchAsync.js";
import sendResponse from "../../utils/sendResponse.js";
import { ReviewService } from "./review.service.js";

const createReview = catchAsync(async (req: Request, res: Response) => {
  const result = await ReviewService.createReview(req.user.id, req.body);
  sendResponse(res, {
    statusCode: StatusCodes.CREATED,
    success: true,
    message: "Review submitted successfully",
    data: result,
  });
});

const getProductReviews = catchAsync(async (req: Request, res: Response) => {
  const result = await ReviewService.getProductReviews(
    req.params.productId as string,
  );
  sendResponse(res, {
    statusCode: StatusCodes.OK,
    success: true,
    message: "Product reviews retrieved successfully",
    data: result,
  });
});

const getHomeReviews = catchAsync(async (_req: Request, res: Response) => {
  const result = await ReviewService.getHomeReviews();
  sendResponse(res, {
    statusCode: StatusCodes.OK,
    success: true,
    message: "Home reviews retrieved successfully",
    data: result,
  });
});

const getAllReviewsAdmin = catchAsync(async (_req: Request, res: Response) => {
  const result = await ReviewService.getAllReviewsAdmin();
  sendResponse(res, {
    statusCode: StatusCodes.OK,
    success: true,
    message: "All reviews retrieved successfully",
    data: result,
  });
});

const toggleHomeVisibility = catchAsync(async (req: Request, res: Response) => {
  const result = await ReviewService.toggleHomeVisibility(
    req.params.id as string,
    Boolean(req.body.showOnHome),
  );
  sendResponse(res, {
    statusCode: StatusCodes.OK,
    success: true,
    message: "Review visibility updated",
    data: result,
  });
});

const deleteReview = catchAsync(async (req: Request, res: Response) => {
  const result = await ReviewService.deleteReview(req.params.id as string);
  sendResponse(res, {
    statusCode: StatusCodes.OK,
    success: true,
    message: "Review deleted successfully",
    data: result,
  });
});

export const ReviewController = {
  createReview,
  getProductReviews,
  getHomeReviews,
  getAllReviewsAdmin,
  toggleHomeVisibility,
  deleteReview,
};
