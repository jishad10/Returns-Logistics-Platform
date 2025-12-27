import driverWorkSessionModel from "./driverWorkSession.model.js";


export const punchInService = async (driverId) => {
  const existingSession = await driverWorkSessionModel.findOne({
    driver: driverId,
    status: "IN_PROGRESS"
  });

  if (existingSession) {
    throw new Error("You are already punched in");
  }

  return await driverWorkSessionModel.create({
    driver: driverId,
    punchInAt: new Date()
  });
};


export const punchOutService = async (driverId) => {
  const session = await driverWorkSessionModel.findOne({
    driver: driverId,
    status: "IN_PROGRESS"
  });

  if (!session) {
    throw new Error("No active work session found");
  }

  const punchOutAt = new Date();
  const totalMinutes = Math.floor(
    (punchOutAt - session.punchInAt) / 60000
  );

  session.punchOutAt = punchOutAt;
  session.totalMinutes = totalMinutes;
  session.status = "COMPLETED";

  await session.save();
  return session;
};
