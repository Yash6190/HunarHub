const mongoose = require("mongoose");

const serviceRequestSchema = new mongoose.Schema(
  {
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

    requirements: {
      type: String,
      required: true,
      trim: true,
    },

    budget: {
      type: Number,
      min: 0,
      default: null,
    },

    preferredDate: {
      type: Date,
      default: null,
    },

    referenceImages: {
      type: [String],
      default: [],
    },

    status: {
      type: String,
      enum: ["pending", "accepted", "rejected", "completed"],
      default: "pending",
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model(
  "ServiceRequest",
  serviceRequestSchema
);