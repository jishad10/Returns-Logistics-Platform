import express from "express";
import { verifyToken, adminMiddleware } from "../../core/middlewares/authMiddleware.js";
import {
  createPlanController,
  getPlansController,
  getPlanByIdController,
  updatePlanController,
  deletePlanController,
  getRecentTransactionsController,
  getRecentTransactionByIdController
} from "./plan.controller.js";

const router = express.Router();


router.get(
  "/recent-transactions",
  verifyToken,
  adminMiddleware,
  getRecentTransactionsController
);

router.post("/", verifyToken, adminMiddleware, createPlanController);
router.get("/", getPlansController);
router.get("/:id", verifyToken, adminMiddleware, getPlanByIdController);
router.put("/:id", verifyToken, adminMiddleware, updatePlanController);
router.delete("/:id", verifyToken, adminMiddleware, deletePlanController);

router.get(
  "/recent-transactions/:id",
  verifyToken,
  adminMiddleware,
  getRecentTransactionByIdController
);


export default router;
