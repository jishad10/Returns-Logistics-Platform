// src/entities/dashboard/dashboard.routes.js
import express from "express";
import { verifyToken, adminMiddleware } from "../../core/middlewares/authMiddleware.js";
import { getDashboardTotalsController } from "./dashboard.controller.js";

const router = express.Router();

// ✅ totals: totalUsers + totalApprovedDrivers
router.get("/totals", verifyToken, adminMiddleware, getDashboardTotalsController);

export default router;
