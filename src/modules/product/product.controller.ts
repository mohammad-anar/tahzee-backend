import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import ApiError from "../../utils/ApiError.js";
import catchAsync from "../../utils/catchAsync.js";
import sendResponse from "../../utils/sendResponse.js";
import { toUploadPath } from "../../middleware/fileUpload.middleware.js";
import { ProductService } from "./product.service.js";

function parseBoolean(val: unknown, fallback = true): boolean {
  if (typeof val === "boolean") return val;
  if (typeof val === "string") return val === "true";
  return fallback;
}

function parseJsonArray<T>(val: unknown): T[] | undefined {
  if (!val) return undefined;
  if (Array.isArray(val)) return val as T[];
  if (typeof val === "string") {
    try {
      return JSON.parse(val) as T[];
    } catch {
      return undefined;
    }
  }
  return undefined;
}

const getAllProducts = catchAsync(async (req: Request, res: Response) => {
  const result = await ProductService.getAllProducts({
    category: req.query.category as string | undefined,
    subCategory: req.query.subCategory as string | undefined,
    search: req.query.search as string | undefined,
    sort: req.query.sort as string | undefined,
    page: req.query.page ? Number(req.query.page) : 1,
    limit: req.query.limit ? Number(req.query.limit) : 10,
    includeInactive: req.query.includeInactive === "true",
  });

  sendResponse(res, {
    statusCode: StatusCodes.OK,
    success: true,
    message: "Products retrieved successfully",
    pagination: {
      page: result.meta.page,
      limit: result.meta.limit,
      total: result.meta.total,
      totalPage: result.meta.totalPages,
    },
    data: result.data,
  });
});

const getTopSellingProducts = catchAsync(
  async (req: Request, res: Response) => {
    const limit = req.query.limit ? Number(req.query.limit) : 3;
    const result = await ProductService.getTopSellingProducts(limit);
    sendResponse(res, {
      statusCode: StatusCodes.OK,
      success: true,
      message: "Top selling products retrieved successfully",
      data: result,
    });
  },
);

const getProductByIdOrSlug = catchAsync(
  async (req: Request, res: Response) => {
    const result = await ProductService.getProductByIdOrSlug(
      req.params.id as string,
    );
    sendResponse(res, {
      statusCode: StatusCodes.OK,
      success: true,
      message: "Product details retrieved successfully",
      data: result,
    });
  },
);

const createProduct = catchAsync(async (req: Request, res: Response) => {
  const files = req.files as
    | Record<string, Express.Multer.File[]>
    | undefined;

  const img1File = files?.primaryImage1?.[0];
  const img2File = files?.primaryImage2?.[0];

  if (!img1File || !img2File) {
    throw new ApiError(
      StatusCodes.BAD_REQUEST,
      "Both primaryImage1 and primaryImage2 are required",
    );
  }

  const galleryFiles = files?.galleryImages || [];
  const galleryImages = galleryFiles.map((f) => toUploadPath(f.path));
  const sizes = parseJsonArray<{ size: string; stock: number }>(req.body.sizes);

  const result = await ProductService.createProduct({
    title: req.body.title,
    description: req.body.description,
    price: Number(req.body.price),
    discountPercent: Number(req.body.discountPercent) || 0,
    primaryImage1: toUploadPath(img1File.path),
    primaryImage2: toUploadPath(img2File.path),
    galleryImages,
    categoryId: req.body.categoryId,
    subCategoryId: req.body.subCategoryId || null,
    isActive: parseBoolean(req.body.isActive, true),
    shippingNote: req.body.shippingNote || null,
    sizes,
  });

  sendResponse(res, {
    statusCode: StatusCodes.CREATED,
    success: true,
    message: "Product created successfully",
    data: result,
  });
});

const updateProduct = catchAsync(async (req: Request, res: Response) => {
  const files = req.files as
    | Record<string, Express.Multer.File[]>
    | undefined;

  const img1File = files?.primaryImage1?.[0];
  const img2File = files?.primaryImage2?.[0];
  const newGalleryFiles = files?.galleryImages || [];

  const existingGallery = parseJsonArray<string>(
    req.body.existingGalleryImages,
  );
  const uploadedGallery = newGalleryFiles.map((f) => toUploadPath(f.path));
  const galleryImages =
    existingGallery !== undefined || uploadedGallery.length > 0
      ? [...(existingGallery || []), ...uploadedGallery]
      : undefined;

  const sizes = parseJsonArray<{ size: string; stock: number }>(req.body.sizes);

  const result = await ProductService.updateProduct(req.params.id as string, {
    ...(req.body.title !== undefined && { title: req.body.title }),
    ...(req.body.description !== undefined && {
      description: req.body.description,
    }),
    ...(req.body.price !== undefined && { price: Number(req.body.price) }),
    ...(req.body.discountPercent !== undefined && {
      discountPercent: Number(req.body.discountPercent),
    }),
    ...(img1File && { primaryImage1: toUploadPath(img1File.path) }),
    ...(img2File && { primaryImage2: toUploadPath(img2File.path) }),
    ...(galleryImages !== undefined && { galleryImages }),
    ...(req.body.categoryId !== undefined && {
      categoryId: req.body.categoryId,
    }),
    ...(req.body.subCategoryId !== undefined && {
      subCategoryId: req.body.subCategoryId || null,
    }),
    ...(req.body.isActive !== undefined && {
      isActive: parseBoolean(req.body.isActive, true),
    }),
    ...(req.body.shippingNote !== undefined && {
      shippingNote: req.body.shippingNote,
    }),
    ...(sizes !== undefined && { sizes }),
  });

  sendResponse(res, {
    statusCode: StatusCodes.OK,
    success: true,
    message: "Product updated successfully",
    data: result,
  });
});

const deleteProduct = catchAsync(async (req: Request, res: Response) => {
  const result = await ProductService.deleteProduct(req.params.id as string);
  sendResponse(res, {
    statusCode: StatusCodes.OK,
    success: true,
    message: "Product deleted successfully",
    data: result,
  });
});

export const ProductController = {
  getAllProducts,
  getTopSellingProducts,
  getProductByIdOrSlug,
  createProduct,
  updateProduct,
  deleteProduct,
};
