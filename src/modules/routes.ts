import express from "express";
import { AuthRoutes } from "./auth/auth.route.js";
import { BannerRoutes } from "./banner/banner.route.js";
import { CategoryRoutes } from "./category/category.route.js";
import { OrderRoutes } from "./order/order.route.js";
import { ProductRoutes } from "./product/product.route.js";
import { ReviewRoutes } from "./review/review.route.js";
import { SettingsRoutes } from "./settings/settings.route.js";
import { UserRoutes } from "./user/user.route.js";

const router = express.Router();

const moduleRoutes = [
  { path: "/auth", route: AuthRoutes },
  { path: "/users", route: UserRoutes },
  { path: "/categories", route: CategoryRoutes },
  { path: "/products", route: ProductRoutes },
  { path: "/orders", route: OrderRoutes },
  { path: "/reviews", route: ReviewRoutes },
  { path: "/banners", route: BannerRoutes },
  { path: "/settings", route: SettingsRoutes },
];

moduleRoutes.forEach((route) => router.use(route.path, route.route));

export default router;
