
const mongoose = require("mongoose");

const serviceOrderSchema = new mongoose.Schema(
  {
    orderNumber: {
      type: String,
      required: true,
      unique: true,
    },

    serviceRequest: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ServiceRequest",
      required: true,
      unique: true,
    },

    service: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Service",
      required: true,
    },

    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    maker: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    amount: {
      type: Number,
      required: true,
      min: 1,
    },

    paymentMethod: {
      type: String,
      enum: ["ONLINE"],
      default: "ONLINE",
    },

    paymentStatus: {
      type: String,
      enum: ["pending", "paid", "failed", "refunded"],
      default: "pending",
    },

    serviceStatus: {
      type: String,
      enum: [
        "awaiting_payment",
        "ready_to_start",
        "in_progress",
        "completed",
      ],
      default: "awaiting_payment",
    },

    // Delivery is managed separately by the admin.
    deliveryStatus: {
      type: String,
      enum: [
        "not_started",
        "dispatched",
        "in_transit",
        "delivered",
      ],
      default: "not_started",
    },

    deliveryUpdatedAt: {
      type: Date,
      default: null,
    },

    deliveryNote: {
      type: String,
      default: "",
      trim: true,
    },

    razorpayOrderId: {
      type: String,
      default: null,
    },

    razorpayPaymentId: {
      type: String,
      default: null,
    },

    paidAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("ServiceOrder", serviceOrderSchema);
