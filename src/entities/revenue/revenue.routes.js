import express from "express";
import { verifyToken, adminMiddleware } from "../../core/middlewares/authMiddleware.js";
import {
  getRevenueSummaryController,
  getRevenueListController,
  getRevenueByIdController
} from "./revenue.controller.js";

const router = express.Router();

// total revenue (PAID only)
router.get("/summary", verifyToken, adminMiddleware, getRevenueSummaryController);

// table list (pagination + search + status)
router.get("/", verifyToken, adminMiddleware, getRevenueListController);

// view details (eye icon)
router.get("/:id", verifyToken, adminMiddleware, getRevenueByIdController);

export default router;
