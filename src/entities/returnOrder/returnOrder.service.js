import ReturnOrder from "./returnOrder.model.js";
import User from "../auth/auth.model.js";
import mongoose from "mongoose";
import { cloudinaryUpload } from "../../lib/cloudinaryUpload.js";

const toInt = (v, fallback = 0) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
};

const toBool = (v) => v === true || v === "true" || v === 1 || v === "1";

// ─────────────────────────────
// CREATE
// ─────────────────────────────
export const createReturnOrderService = async (userId, payload, files) => {
  const user = await User.findById(userId).select(
    "_id firstName lastName email phone pickupAddress"
  );
  if (!user) throw new Error("User not found");

  // Customer info fallback from user profile
  const firstName = payload.firstName ?? user.firstName;
  const lastName = payload.lastName ?? user.lastName;
  const email = payload.email ?? user.email;
  const phone = payload.phone ?? user.phone ?? "";
  const pickupAddress = payload.pickupAddress ?? user.pickupAddress ?? "";

  const zipCode = payload.zipCode || "";
  const street = payload.street || "";
  const city = payload.city || "";
  const pickupInstructions = payload.pickupInstructions || "";

  // Package details
  const returnStore = payload.returnStore;
  const numberOfPackages = toInt(payload.numberOfPackages, 0);

  // packages JSON string required (because multipart form-data)
  // Example: [{"packageNumber":"PKG-001"},{"packageNumber":"PKG-002"}]
  let packagesMeta = [];
  try {
    packagesMeta = payload.packages ? JSON.parse(payload.packages) : [];
  } catch {
    throw new Error("Invalid packages format");
  }

  // Extra options
  const isReturningAnotherStore = toBool(payload.isReturningAnotherStore);
  const printShippingLabel = toBool(payload.printShippingLabel);

  const hasReceipt = toBool(payload.hasReceipt);
  const creditCardLast4 = payload.creditCardLast4 || "";

  const needShippingLabel = toBool(payload.needShippingLabel);
  const pickupAndReturnAddress = payload.pickupAndReturnAddress || "";
  const productLength = payload.productLength || "";
  const productWidth = payload.productWidth || "";
  const productHeight = payload.productHeight || "";
  const productWeight = payload.productWeight || "";

  const leaveMessage = toBool(payload.leaveMessage);
  const messageNote = payload.messageNote || "";

  // ─────────────────────────────
  // Validations
  // ─────────────────────────────
  if (!firstName || !lastName || !email || !phone || !pickupAddress) {
    throw new Error("Missing required fields");
  }

  if (!returnStore) throw new Error("Return store is required");
  if (!numberOfPackages || numberOfPackages < 1) {
    throw new Error("Number of packages is required");
  }

  if (!Array.isArray(packagesMeta) || packagesMeta.length !== numberOfPackages) {
    throw new Error("Packages count mismatch");
  }

  if (hasReceipt && !creditCardLast4) {
    throw new Error("creditCardLast4 is required");
  }

  if (needShippingLabel) {
    if (!pickupAndReturnAddress) {
      throw new Error("pickupAndReturnAddress is required");
    }
    if (!productLength || !productWidth || !productHeight || !productWeight) {
      throw new Error("Product dimensions and weight are required");
    }
  }

  // ─────────────────────────────
  // Upload barcode images per package
  // Fields expected: barcode_0, barcode_1, barcode_2 ... (multiple files each)
  // ─────────────────────────────
  const packages = [];

  for (let i = 0; i < numberOfPackages; i++) {
    const meta = packagesMeta[i];
    const packageNumber = meta?.packageNumber;

    if (!packageNumber) throw new Error(`Package number missing at index ${i}`);

    const fieldName = `barcode_${i}`;
    const pkgFiles = files?.[fieldName] || [];
    const barcodeImages = [];

    for (const f of pkgFiles) {
      const up = await cloudinaryUpload(
        f.path,
        `barcode-${userId}-${i}-${Date.now()}`,
        "return-orders/barcodes"
      );
      if (up?.secure_url) barcodeImages.push(up.secure_url);
    }

    packages.push({ packageNumber, barcodeImages });
  }

  const order = await ReturnOrder.create({
    user: userId,

    firstName,
    lastName,
    email,
    phone,
    pickupAddress,
    zipCode,
    street,
    city,
    pickupInstructions,

    returnStore,
    numberOfPackages,
    packages,

    isReturningAnotherStore,
    printShippingLabel,

    hasReceipt,
    creditCardLast4: hasReceipt ? creditCardLast4 : "",

    needShippingLabel,
    pickupAndReturnAddress: needShippingLabel ? pickupAndReturnAddress : "",
    productLength: needShippingLabel ? productLength : "",
    productWidth: needShippingLabel ? productWidth : "",
    productHeight: needShippingLabel ? productHeight : "",
    productWeight: needShippingLabel ? productWeight : "",

    leaveMessage,
    messageNote: leaveMessage ? messageNote : "",

    status: "PENDING",
  });

  return order;
};

// ─────────────────────────────
// LIST
// ─────────────────────────────
export const getMyReturnOrdersService = async (userId, { page = 1, limit = 10, status }) => {
  page = Number(page);
  limit = Number(limit);

  const filter = { user: userId };
  if (status) filter.status = status;

  const skip = (page - 1) * limit;

  const [data, totalData, totalPackagesAgg] = await Promise.all([
    ReturnOrder.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    ReturnOrder.countDocuments(filter),
    ReturnOrder.aggregate([
      { $match: { user: new mongoose.Types.ObjectId(userId), ...(status ? { status } : {}) } },
      { $group: { _id: null, totalPackages: { $sum: "$numberOfPackages" } } }
    ])
  ]);

  const totalPackages = totalPackagesAgg?.[0]?.totalPackages || 0;
  const totalPages = Math.ceil(totalData / limit);

  return {
    data,
    totalPackages, // ✅ this is your "Total Package Returns"
    pagination: {
      currentPage: page,
      totalPages,
      totalData,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1,
    },
  };
};


// ─────────────────────────────
// DETAILS
// ─────────────────────────────
export const getMyReturnOrderByIdService = async (userId, orderId) => {
  const order = await ReturnOrder.findOne({ _id: orderId, user: userId });
  if (!order) throw new Error("Order not found");
  return order;
};

// ─────────────────────────────
// UPDATE (TEXT + FILES) while PENDING
// ─────────────────────────────
export const updateMyReturnOrderService = async (userId, orderId, payload, files) => {
  const order = await ReturnOrder.findOne({ _id: orderId, user: userId });
  if (!order) throw new Error("Order not found");

  // Cancel using update: status=CANCELLED
  if (payload.status === "CANCELLED") {
    if (["COMPLETED", "CANCELLED"].includes(order.status)) {
      throw new Error("Order can’t be cancelled");
    }
    order.status = "CANCELLED";
    await order.save();
    return order;
  }

  // Only editable while pending
  if (order.status !== "PENDING") throw new Error("Order can’t be updated now");

  // ─────────────────────────────
  // Update normal text fields (if sent)
  // ─────────────────────────────
  const updatable = [
    "firstName",
    "lastName",
    "pickupAddress",
    "phone",
    "email",
    "zipCode",
    "street",
    "city",
    "pickupInstructions",
    "returnStore",
  ];

  updatable.forEach((k) => {
    if (payload[k] !== undefined) order[k] = payload[k];
  });

  // ─────────────────────────────
  // Booleans + conditional fields
  // ─────────────────────────────
  if (payload.isReturningAnotherStore !== undefined) {
    order.isReturningAnotherStore = toBool(payload.isReturningAnotherStore);
  }
  if (payload.printShippingLabel !== undefined) {
    order.printShippingLabel = toBool(payload.printShippingLabel);
  }

  if (payload.hasReceipt !== undefined) {
    order.hasReceipt = toBool(payload.hasReceipt);
    if (!order.hasReceipt) order.creditCardLast4 = "";
  }
  if (payload.creditCardLast4 !== undefined) {
    order.creditCardLast4 = payload.creditCardLast4 || "";
  }

  if (payload.needShippingLabel !== undefined) {
    order.needShippingLabel = toBool(payload.needShippingLabel);
    if (!order.needShippingLabel) {
      order.pickupAndReturnAddress = "";
      order.productLength = "";
      order.productWidth = "";
      order.productHeight = "";
      order.productWeight = "";
    }
  }

  // allow red fields update
  if (payload.pickupAndReturnAddress !== undefined) {
    order.pickupAndReturnAddress = payload.pickupAndReturnAddress || "";
  }
  if (payload.productLength !== undefined) order.productLength = payload.productLength || "";
  if (payload.productWidth !== undefined) order.productWidth = payload.productWidth || "";
  if (payload.productHeight !== undefined) order.productHeight = payload.productHeight || "";
  if (payload.productWeight !== undefined) order.productWeight = payload.productWeight || "";

  if (payload.leaveMessage !== undefined) {
    order.leaveMessage = toBool(payload.leaveMessage);
    if (!order.leaveMessage) order.messageNote = "";
  }
  if (payload.messageNote !== undefined) {
    order.messageNote = payload.messageNote || "";
  }

  // ─────────────────────────────
  // Update packageNumbers (optional if packages JSON sent)
  // ─────────────────────────────
  if (payload.packages !== undefined) {
    let packagesMeta = [];
    try {
      packagesMeta = payload.packages ? JSON.parse(payload.packages) : [];
    } catch {
      throw new Error("Invalid packages format");
    }

    if (!Array.isArray(packagesMeta) || packagesMeta.length !== order.numberOfPackages) {
      throw new Error("Packages count mismatch");
    }

    if (!Array.isArray(order.packages)) order.packages = [];
    while (order.packages.length < order.numberOfPackages) {
      order.packages.push({ packageNumber: "", barcodeImages: [] });
    }

    for (let i = 0; i < order.numberOfPackages; i++) {
      if (packagesMeta[i]?.packageNumber !== undefined) {
        order.packages[i].packageNumber = packagesMeta[i].packageNumber || "";
      }
    }
  }

  // ─────────────────────────────
  // ✅ Replace barcode images only for uploaded indices
  // ─────────────────────────────
  if (files && typeof files === "object") {
    if (!Array.isArray(order.packages)) order.packages = [];
    while (order.packages.length < order.numberOfPackages) {
      order.packages.push({ packageNumber: "", barcodeImages: [] });
    }

    for (let i = 0; i < order.numberOfPackages; i++) {
      const fieldName = `barcode_${i}`;
      const pkgFiles = files?.[fieldName] || [];

      if (pkgFiles.length > 0) {
        const barcodeImages = [];

        for (const f of pkgFiles) {
          const up = await cloudinaryUpload(
            f.path,
            `barcode-${userId}-${i}-${Date.now()}`,
            "return-orders/barcodes"
          );
          if (up?.secure_url) barcodeImages.push(up.secure_url);
        }

        // replace old barcodes for this package
        order.packages[i].barcodeImages = barcodeImages;
      }
    }
  }

  // ─────────────────────────────
  // Validations
  // ─────────────────────────────
  if (order.hasReceipt && !order.creditCardLast4) {
    throw new Error("creditCardLast4 is required");
  }

  if (order.needShippingLabel) {
    if (!order.pickupAndReturnAddress) throw new Error("pickupAndReturnAddress is required");
    if (!order.productLength || !order.productWidth || !order.productHeight || !order.productWeight) {
      throw new Error("Product dimensions and weight are required");
    }
  }

  await order.save();
  return order;
};

export const driverUpdateReturnOrderStatusService = async (driverId, orderId, status) => {
  if (!status) throw new Error("Status is required");

  const allowed = ["ON_MY_WAY", "PICKED_UP", "COMPLETED"];
  if (!allowed.includes(status)) throw new Error("Invalid status");

  const order = await ReturnOrder.findById(orderId);
  if (!order) throw new Error("Order not found");

  // block updates if already completed/cancelled
  if (["COMPLETED", "CANCELLED"].includes(order.status)) {
    throw new Error("Order can’t be updated now");
  }

  // Optional: enforce flow order (recommended)
  const flow = {
    PENDING: ["ON_MY_WAY"],
    ON_MY_WAY: ["PICKED_UP"],
    PICKED_UP: ["COMPLETED"]
  };

  const possible = flow[order.status] || [];
  if (!possible.includes(status)) {
    throw new Error("Invalid status flow");
  }

  order.status = status;
  await order.save();

  return order;
};


export const addReviewToReturnOrderService = async (userId, orderId, { rating, comment }) => {
  if (!rating) throw new Error("Rating is required");
  const r = Number(rating);
  if (!Number.isFinite(r) || r < 1 || r > 5) throw new Error("Rating must be 1 to 5");

  const order = await ReturnOrder.findOne({ _id: orderId, user: userId });
  if (!order) throw new Error("Order not found");

  if (order.status !== "COMPLETED") throw new Error("You can review only after delivery completed");

  // optional: prevent multiple reviews
  if (order.review?.rating) throw new Error("Review already submitted");

  order.review = {
    rating: r,
    comment: comment ? String(comment).trim() : "",
    reviewedAt: new Date()
  };

  await order.save();
  return order;
};

export const getAllReviewsService = async ({ page = 1, limit = 10 }) => {
  page = Number(page);
  limit = Number(limit);

  const filter = { "review.rating": { $ne: null } };

  const skip = (page - 1) * limit;

  const [data, totalData] = await Promise.all([
    ReturnOrder.find(filter)
      .select("review firstName lastName returnStore status createdAt updatedAt")
      .sort({ "review.reviewedAt": -1 }) // ✅ latest first
      .skip(skip)
      .limit(limit),
    ReturnOrder.countDocuments(filter),
  ]);

  const totalPages = Math.ceil(totalData / limit);

  return {
    data,
    pagination: {
      currentPage: page,
      totalPages,
      totalData,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1,
    },
  };
};
