import mongoose from 'mongoose';

const PackageSchema = new mongoose.Schema(
  {
    packageNumber: { type: String, required: true, trim: true },
    barcodeImages: { type: [String], default: [] } // store uploaded URLs
  },
  { _id: false }
);

const ReturnOrderSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },

    // ─────────────────────────────
    // Customer Information (Form 1)
    // ─────────────────────────────
    firstName: { type: String, required: true, trim: true },
    lastName: { type: String, required: true, trim: true },
    pickupAddress: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true },

    zipCode: { type: String, default: '', trim: true },
    street: { type: String, default: '', trim: true },
    city: { type: String, default: '', trim: true },

    pickupInstructions: { type: String, default: '', trim: true },

    // ─────────────────────────────
    // Package Details (Form 2)
    // ─────────────────────────────
    returnStore: { type: String, required: true, trim: true },
    numberOfPackages: { type: Number, required: true, min: 1 },
    packages: { type: [PackageSchema], default: [] },

    // ─────────────────────────────
    // Extra Options (Form 3)
    // ─────────────────────────────
    isReturningAnotherStore: { type: Boolean, default: false },

    // Request to print shipping label (extra fee note in UI)
    printShippingLabel: { type: Boolean, default: false },

    // Package with receipt?
    hasReceipt: { type: Boolean, default: false },
    creditCardLast4: { type: String, default: '', trim: true },

    // Need us to create shipping label?
    needShippingLabel: { type: Boolean, default: false },

    // Red fields (only meaningful when needShippingLabel = true)
    pickupAndReturnAddress: { type: String, default: '', trim: true },
    productLength: { type: String, default: '', trim: true },
    productWidth: { type: String, default: '', trim: true },
    productHeight: { type: String, default: '', trim: true },
    productWeight: { type: String, default: '', trim: true },

    // Message System
    leaveMessage: { type: Boolean, default: false },
    messageNote: { type: String, default: '', trim: true },

    // ─────────────────────────────
    // Status for list screen
    // ─────────────────────────────
    status: {
      type: String,
      enum: ['PENDING', 'ON_MY_WAY', 'PICKED_UP', 'COMPLETED', 'CANCELLED'],
      default: 'PENDING',
      index: true
    },

    review: {
      rating: { type: Number, min: 1, max: 5, default: null }, // stars
      comment: { type: String, default: '', trim: true },
      reviewedAt: { type: Date, default: null }
    }
  },
  { timestamps: true }
);

const ReturnOrder =
  mongoose.models.ReturnOrder ||
  mongoose.model('ReturnOrder', ReturnOrderSchema);

export default ReturnOrder;
