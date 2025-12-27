import express from "express";
import { driverMiddleware, verifyToken } from "../../core/middlewares/authMiddleware.js";
import { punchIn, punchOut } from "./driverWorkSession.controller.js";


const router = express.Router();


router.post("/punch-in", verifyToken, driverMiddleware, punchIn);
router.post("/punch-out", verifyToken, driverMiddleware, punchOut);

export default router;
