import { Request } from "express";
import fs from "fs";
import multer from "multer";
import path from "path";
import ApiError from "../utils/ApiError.js";
import { StatusCodes } from "http-status-codes";

export const fileUploadHandler = (subFolder = "image") => {
  const baseUploadDir = path.join(process.cwd(), "uploads");

  if (!fs.existsSync(baseUploadDir)) {
    fs.mkdirSync(baseUploadDir, { recursive: true });
  }

  const createFolder = (folderPath: string) => {
    if (!fs.existsSync(folderPath)) {
      fs.mkdirSync(folderPath, { recursive: true });
    }
  };

  const storage = multer.diskStorage({
    destination: (_req, file, cb) => {
      let uploadDir: string;
      switch (file.fieldname) {
        case "primaryImage1":
        case "primaryImage2":
        case "galleryImages":
          uploadDir = path.join(baseUploadDir, "products");
          break;
        case "bannerImage":
          uploadDir = path.join(baseUploadDir, "banners");
          break;
        case "profileImage":
        case "avatar":
          uploadDir = path.join(baseUploadDir, "avatars");
          break;
        case "image":
          uploadDir = path.join(baseUploadDir, subFolder);
          break;
        case "media":
        case "video":
          uploadDir = path.join(baseUploadDir, "media");
          break;
        case "doc":
        case "document":
          uploadDir = path.join(baseUploadDir, "doc");
          break;
        default:
          uploadDir = path.join(baseUploadDir, subFolder);
      }
      createFolder(uploadDir);
      cb(null, uploadDir);
    },
    filename: (_req, file, cb) => {
      const fileExt = path.extname(file.originalname);
      const baseName = file.originalname
        .replace(fileExt, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "");
      const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e6)}`;
      cb(null, `${baseName || "file"}-${uniqueSuffix}${fileExt}`);
    },
  });

  const fileFilter = (_req: Request, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
    const imageFields = [
      "image",
      "profileImage",
      "avatar",
      "primaryImage1",
      "primaryImage2",
      "galleryImages",
      "bannerImage",
    ];
    if (imageFields.includes(file.fieldname)) {
      if (
        file.mimetype === "image/jpeg" ||
        file.mimetype === "image/png" ||
        file.mimetype === "image/jpg" ||
        file.mimetype === "image/webp"
      ) {
        cb(null, true);
      } else {
        cb(
          new ApiError(
            StatusCodes.BAD_REQUEST,
            "Only .jpeg, .png, .jpg, .webp files are supported",
          ) as unknown as Error,
        );
      }
    } else {
      cb(null, true);
    }
  };

  return multer({
    storage,
    fileFilter,
    limits: {
      fileSize: 10 * 1024 * 1024, // 10MB per file
    },
  });
};

export function toUploadPath(filePath: string): string {
  const normalized = filePath.replace(/\\/g, "/");
  const idx = normalized.indexOf("/uploads/");
  if (idx !== -1) {
    return normalized.slice(idx);
  }
  return `/uploads/${path.basename(normalized)}`;
}
