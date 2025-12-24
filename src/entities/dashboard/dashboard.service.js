import User from "../auth/auth.model.js";
import RoleType from "../../lib/types.js";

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