import { generateResponse } from "../../lib/responseFormate.js";
import { punchInService, punchOutService } from "./driverWorkSession.service.js";


export const punchIn = async (req, res) => {
  try {
    const session = await punchInService(req.user._id);

    return generateResponse(
      res,
      201,
      true,
      "Work session started",
      session
    );
  } catch (error) {
    return generateResponse(
      res,
      400,
      false,
      error.message,
      null
    );
  }
};


export const punchOut = async (req, res) => {
  try {
    const session = await punchOutService(req.user._id);

    return generateResponse(
      res,
      200,
      true,
      "Work session completed",
      session
    );
  } catch (error) {
    return generateResponse(
      res,
      400,
      false,
      error.message,
      null
    );
  }
};


