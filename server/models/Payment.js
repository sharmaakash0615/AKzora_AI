



import mongoose from "mongoose";

const paymentSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    paymentType: {
      type: String,
      enum: ["subscription", "credit_pack"],
      default: "credit_pack",
      required: true,
    },

    planId: {
      type: String,
      required: true,
    },

    amount: {
      type: Number,
      required: true,
      min: 0,
    },

    currency: {
      type: String,
      default: "INR",
    },

    credits: {
      type: Number,
      required: true,
      min: 0,
    },

    dailyCreditLimit: {
      type: Number,
      default: 0,
      min: 0,
    },

    // Razorpay Order ID - credit pack purchases
    razorpayOrderId: {
      type: String,
      default: undefined,
      sparse: true,
      unique: true,
    },

    // Razorpay Subscription ID
    // Multiple recurring payments can belong to one subscription.
    razorpaySubscriptionId: {
      type: String,
      default: null,
      index: true,
    },

    // Razorpay Payment ID
    razorpayPaymentId: {
      type: String,
      default: null,
      index: true,
    },

    razorpaySignature: {
      type: String,
      default: null,
    },

    status: {
      type: String,
      enum: ["pending", "paid", "failed", "cancelled"],
      default: "pending",
      index: true,
    },

    // Backward compatibility
    isPaid: {
      type: Boolean,
      default: false,
    },

    purchasedAt: {
      type: Date,
      default: null,
    },

    expiresAt: {
      type: Date,
      default: null,
    },

    razorpayEventId: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Efficient payment lookups
paymentSchema.index({ userId: 1, paymentType: 1, status: 1 });
paymentSchema.index({ razorpaySubscriptionId: 1, status: 1 });

const Payment = mongoose.model("Payment", paymentSchema);

export default Payment;
