import User from "../auth/auth.model.js";
import RoleType from "../../lib/types.js";
import Payment from "../payment/payment.model.js";


export const getDashboardTotalsService = async () => {
  const [totalUsers, totalApprovedDrivers] = await Promise.all([
    User.countDocuments({ role: RoleType.USER }),
    User.countDocuments({
      role: RoleType.DRIVER,
      driverRequestStatus: "APPROVED"
    })
  ]);

  return { totalUsers, totalApprovedDrivers };
};


const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

const buildEmptyMonths = () =>
  MONTHS.map((m) => ({
    month: m,
    revenue: 0
  }));

export const getDashboardGrowthService = async ({ year }) => {
  const y = Number(year) || new Date().getFullYear();

  const start = new Date(Date.UTC(y, 0, 1));
  const end = new Date(Date.UTC(y + 1, 0, 1));

  // 1️⃣ PAID payments revenue
  const paymentMonthly = await Payment.aggregate([
    {
      $match: {
        status: "PAID",
        createdAt: { $gte: start, $lt: end }
      }
    },
    {
      $group: {
        _id: { $month: "$createdAt" },
        total: { $sum: "$amount" }
      }
    }
  ]);

  // 2️⃣ Plan purchases revenue (subscription start date)
  const planMonthly = await User.aggregate([
    {
      $match: {
        role: RoleType.USER,
        "subscription.planId": { $ne: null },
        "subscription.startDate": { $gte: start, $lt: end }
      }
    },
    {
      $lookup: {
        from: "plans",
        localField: "subscription.planId",
        foreignField: "_id",
        as: "plan"
      }
    },
    { $unwind: "$plan" },
    {
      $group: {
        _id: { $month: "$subscription.startDate" },
        total: { $sum: "$plan.price" }
      }
    }
  ]);

  const months = buildEmptyMonths();

  // merge revenues
  for (const row of paymentMonthly) {
    const idx = row._id - 1;
    if (months[idx]) months[idx].revenue += Number(row.total || 0);
  }

  for (const row of planMonthly) {
    const idx = row._id - 1;
    if (months[idx]) months[idx].revenue += Number(row.total || 0);
  }

  return {
    year: y,
    items: months
  };
};