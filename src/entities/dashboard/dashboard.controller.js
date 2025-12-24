// src/entities/dashboard/dashboard.controller.js
import { generateResponse } from "../../lib/responseFormate.js";
import { getDashboardTotalsService } from "./dashboard.service.js";

export const getDashboardTotalsController = async (req, res, next) => {
  try {
    const data = await getDashboardTotalsService();
    return generateResponse(res, 200, true, "Dashboard totals fetched", data);
  } catch (err) {
    return next(err);
  }
};
