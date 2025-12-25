// src/entities/dashboard/dashboard.routes.js
import express from "express";
import { verifyToken, adminMiddleware } from "../../core/middlewares/authMiddleware.js";
import { getDashboardGrowthController, getDashboardTotalsController,getDashboardReturnOrdersController } from "./dashboard.controller.js";

const router = express.Router();

// ✅ totals: totalUsers + totalApprovedDrivers
router.get("/totals", verifyToken, adminMiddleware, getDashboardTotalsController);

router.get("/growth", verifyToken, adminMiddleware, getDashboardGrowthController);
router.get("/return-orders", verifyToken, adminMiddleware, getDashboardReturnOrdersController);
export default router;
