import { generateResponse } from "../../lib/responseFormate.js";
import {
  createReturnOrderService,
  getMyReturnOrdersService,
  getMyReturnOrderByIdService,
  updateMyReturnOrderService,
} from "./returnOrder.service.js";

export const createReturnOrder = async (req, res, next) => {
  try {
    const order = await createReturnOrderService(req.user._id, req.body, req.files);
    return generateResponse(res, 201, true, "Return order created", order);
  } catch (err) {
    const msg = err.message;

    if (
      msg === "Missing required fields" ||
      msg === "Invalid packages format" ||
      msg === "Packages count mismatch" ||
      msg === "Return store is required" ||
      msg === "Number of packages is required" ||
      msg === "creditCardLast4 is required" ||
      msg === "pickupAndReturnAddress is required" ||
      msg === "Product dimensions and weight are required" ||
      msg.startsWith("Package number missing")
    ) {
      return generateResponse(res, 400, false, msg, null);
    }

    if (msg === "User not found") {
      return generateResponse(res, 404, false, msg, null);
    }

    return next(err);
  }
};

export const getMyReturnOrders = async (req, res, next) => {
  try {
    const result = await getMyReturnOrdersService(req.user._id, req.query);
    return generateResponse(res, 200, true, "My return orders", result);
  } catch (err) {
    return next(err);
  }
};

export const getMyReturnOrderById = async (req, res, next) => {
  try {
    const order = await getMyReturnOrderByIdService(req.user._id, req.params.id);
    return generateResponse(res, 200, true, "Return order", order);
  } catch (err) {
    if (err.message === "Order not found") {
      return generateResponse(res, 404, false, err.message, null);
    }
    return next(err);
  }
};

export const updateMyReturnOrder = async (req, res, next) => {
  try {
    const order = await updateMyReturnOrderService(
      req.user._id,
      req.params.id,
      req.body,
      req.files // ✅ now we accept barcode files on update too
    );

    const message =
      req.body?.status === "CANCELLED"
        ? "Return order cancelled"
        : "Return order updated";

    return generateResponse(res, 200, true, message, order);
  } catch (err) {
    const msg = err.message;

    if (msg === "Order not found") {
      return generateResponse(res, 404, false, msg, null);
    }
    if (
      msg === "Order can’t be updated now" ||
      msg === "Order can’t be cancelled" ||
      msg === "Invalid packages format" ||
      msg === "Packages count mismatch" ||
      msg === "creditCardLast4 is required" ||
      msg === "pickupAndReturnAddress is required" ||
      msg === "Product dimensions and weight are required"
    ) {
      return generateResponse(res, 403, false, msg, null);
    }

    return next(err);
  }
};

