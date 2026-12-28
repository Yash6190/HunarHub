
const express = require("express");
const crypto = require("crypto");

const router = express.Router();

const ServiceOrder = require("../models/ServiceOrder");
const ServiceRequest = require("../models/ServiceRequest");
const razorpay = require("../config/razorpay");

const { protect, allowRoles } = require("../middleware/authMiddleware");

// ============================================
// HELPERS
// ============================================

const generateOrderNumber = () => {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const randomPart = Math.floor(100000 + Math.random() * 900000);

  return `HHS-${datePart}-${randomPart}`;
};

const validateRazorpayConfig = () => {
  if (
    !process.env.RAZORPAY_KEY_ID ||
    !process.env.RAZORPAY_KEY_SECRET
  ) {
    throw new Error("Razorpay configuration is missing.");
  }
};

// ============================================
// CREATE SERVICE ORDER
// POST /api/service-orders
// Maker only
// ============================================

router.post(
  "/",
  protect,
  allowRoles("maker"),
  async (req, res) => {
    try {
      const { serviceRequestId, amount } = req.body;

      if (
        !serviceRequestId ||
        amount === undefined ||
        amount === null ||
        String(amount).trim() === ""
      ) {
        return res.status(400).json({
          success: false,
          message: "Service request and amount are required.",
        });
      }

      const finalAmount = Number(amount);

      if (
        !Number.isFinite(finalAmount) ||
        finalAmount < 1 ||
        !Number.isSafeInteger(Math.round(finalAmount * 100))
      ) {
        return res.status(400).json({
          success: false,
          message: "Enter a valid amount of at least ₹1.",
        });
      }

      const request = await ServiceRequest.findOne({
        _id: serviceRequestId,
        maker: req.user._id,
        status: "accepted",
      });

      if (!request) {
        return res.status(404).json({
          success: false,
          message: "Accepted service request not found.",
        });
      }

      const existingOrder = await ServiceOrder.findOne({
        serviceRequest: request._id,
      });

      if (existingOrder) {
        return res.status(409).json({
          success: false,
          message: "An order already exists for this service request.",
          order: existingOrder,
        });
      }

      const order = await ServiceOrder.create({
        orderNumber: generateOrderNumber(),
        serviceRequest: request._id,
        service: request.service,
        customer: request.customer,
        maker: request.maker,
        amount: finalAmount,
        paymentStatus: "pending",
        serviceStatus: "awaiting_payment",
      });

      const populatedOrder = await ServiceOrder.findById(order._id)
        .populate("service", "title category images")
        .populate("maker", "name storeName email")
        .populate("customer", "name email")
        .populate("serviceRequest", "requirements preferredDate");

      return res.status(201).json({
        success: true,
        message: "Service order created successfully.",
        order: populatedOrder,
      });
    } catch (error) {
      console.error("Create service order error:", error);

      if (error.code === 11000) {
        return res.status(409).json({
          success: false,
          message: "An order already exists for this service request.",
        });
      }

      return res.status(500).json({
        success: false,
        message: error.message || "Unable to create service order.",
      });
    }
  }
);

// ============================================
// CUSTOMER SERVICE ORDERS
// GET /api/service-orders/my
// ============================================

router.get(
  "/my",
  protect,
  allowRoles("customer"),
  async (req, res) => {
    try {
      const orders = await ServiceOrder.find({
        customer: req.user._id,
      })
        .populate("service", "title category images")
        .populate("maker", "name storeName email")
        .populate("serviceRequest", "requirements preferredDate")
        .sort({ createdAt: -1 });

      return res.json({
        success: true,
        count: orders.length,
        orders,
      });
    } catch (error) {
      console.error("Fetch customer service orders error:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to fetch service orders.",
      });
    }
  }
);

// ============================================
// MAKER SERVICE ORDERS
// GET /api/service-orders/maker
// ============================================

router.get(
  "/maker",
  protect,
  allowRoles("maker"),
  async (req, res) => {
    try {
      const orders = await ServiceOrder.find({
        maker: req.user._id,
      })
        .populate("service", "title category images")
        .populate("customer", "name email")
        .populate("serviceRequest", "requirements preferredDate")
        .sort({ createdAt: -1 });

      return res.json({
        success: true,
        count: orders.length,
        orders,
      });
    } catch (error) {
      console.error("Fetch maker service orders error:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to fetch service orders.",
      });
    }
  }
);

// ============================================
// UPDATE SERVICE PROGRESS
// PATCH /api/service-orders/:id/progress
// Maker only
// ============================================

router.patch(
  "/:id/progress",
  protect,
  allowRoles("maker"),
  async (req, res) => {
    try {
      const { serviceStatus } = req.body;

      const allowedStatuses = ["in_progress", "completed"];

      if (!allowedStatuses.includes(serviceStatus)) {
        return res.status(400).json({
          success: false,
          message: "Invalid service progress status.",
        });
      }

      const order = await ServiceOrder.findOne({
        _id: req.params.id,
        maker: req.user._id,
      });

      if (!order) {
        return res.status(404).json({
          success: false,
          message: "Service order not found.",
        });
      }

      if (order.paymentStatus !== "paid") {
        return res.status(400).json({
          success: false,
          message: "The customer must pay before work can begin.",
        });
      }

      if (serviceStatus === "in_progress") {
        if (order.serviceStatus !== "ready_to_start") {
          return res.status(400).json({
            success: false,
            message: "This service is not ready to start.",
          });
        }
      }

      if (serviceStatus === "completed") {
        if (order.serviceStatus !== "in_progress") {
          return res.status(400).json({
            success: false,
            message: "Only an in-progress service can be completed.",
          });
        }
      }

      order.serviceStatus = serviceStatus;
      await order.save();

      return res.json({
        success: true,
        message:
          serviceStatus === "completed"
            ? "Service marked as completed."
            : "Service progress updated successfully.",
        order,
      });
    } catch (error) {
      console.error("Update service progress error:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to update service progress.",
      });
    }
  }
);

// ============================================
// CREATE RAZORPAY PAYMENT ORDER
// POST /api/service-orders/:id/pay
// Customer only
// ============================================

router.post(
  "/:id/pay",
  protect,
  allowRoles("customer"),
  async (req, res) => {
    try {
      validateRazorpayConfig();

      const order = await ServiceOrder.findOne({
        _id: req.params.id,
        customer: req.user._id,
      });

      if (!order) {
        return res.status(404).json({
          success: false,
          message: "Service order not found.",
        });
      }

      if (order.paymentStatus === "paid") {
        return res.status(400).json({
          success: false,
          message: "This service order has already been paid.",
        });
      }

      if (order.serviceStatus !== "awaiting_payment") {
        return res.status(400).json({
          success: false,
          message: "This service order is not awaiting payment.",
        });
      }

      const amountInPaise = Math.round(order.amount * 100);

      if (!Number.isSafeInteger(amountInPaise)) {
        return res.status(400).json({
          success: false,
          message: "Invalid service order amount.",
        });
      }

      const razorpayOrder = await razorpay.orders.create({
        amount: amountInPaise,
        currency: "INR",
        receipt: order.orderNumber,
        notes: {
          hunarhubServiceOrderId: String(order._id),
          serviceRequestId: String(order.serviceRequest),
          customerId: String(req.user._id),
        },
      });

      order.razorpayOrderId = razorpayOrder.id;
      order.paymentStatus = "pending";

      await order.save();

      return res.status(200).json({
        success: true,
        message: "Service payment order created.",
        orderId: order._id,
        orderNumber: order.orderNumber,
        razorpayOrderId: razorpayOrder.id,
        amount: razorpayOrder.amount,
        currency: razorpayOrder.currency,
        key: process.env.RAZORPAY_KEY_ID,
        customer: {
          name: req.user.name || "",
          email: req.user.email || "",
        },
      });
    } catch (error) {
      console.error("Create service payment error:", error);

      return res.status(500).json({
        success: false,
        message: error.message || "Unable to initiate service payment.",
      });
    }
  }
);


router.patch(
  "/:id/delivery",
  protect,
  allowRoles("admin"),
  async (req, res) => {
    try {
      const { deliveryStatus, deliveryNote } = req.body;

      const allowedStatuses = [
        "dispatched",
        "in_transit",
        "delivered",
      ];

      if (!allowedStatuses.includes(deliveryStatus)) {
        return res.status(400).json({
          success: false,
          message: "Invalid delivery status.",
        });
      }

      const order = await ServiceOrder.findById(req.params.id);

      if (!order) {
        return res.status(404).json({
          success: false,
          message: "Service order not found.",
        });
      }

      if (order.paymentStatus !== "paid") {
        return res.status(400).json({
          success: false,
          message: "Only paid orders can be delivered.",
        });
      }

      if (order.serviceStatus !== "completed") {
        return res.status(400).json({
          success: false,
          message: "Maker must complete the service before delivery.",
        });
      }

      if (order.deliveryStatus === "delivered") {
        return res.status(400).json({
          success: false,
          message: "This order has already been delivered.",
        });
      }

      const statusOrder = [
        "not_started",
        "dispatched",
        "in_transit",
        "delivered",
      ];

      const currentIndex = statusOrder.indexOf(
        order.deliveryStatus
      );

      const nextIndex = statusOrder.indexOf(deliveryStatus);

      if (nextIndex !== currentIndex + 1) {
        return res.status(400).json({
          success: false,
          message: "Please update delivery status in sequence.",
        });
      }

      order.deliveryStatus = deliveryStatus;
      order.deliveryUpdatedAt = new Date();

      if (deliveryNote !== undefined) {
        order.deliveryNote = String(deliveryNote).trim();
      }

      await order.save();

      return res.json({
        success: true,
        message: "Delivery status updated successfully.",
        order,
      });
    } catch (error) {
      console.error("Update delivery status error:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to update delivery status.",
      });
    }
  }
);

// ============================================
// VERIFY RAZORPAY PAYMENT
// POST /api/service-orders/verify
// Customer only
// ============================================

router.post(
  "/verify",
  protect,
  allowRoles("customer"),
  async (req, res) => {
    try {
      validateRazorpayConfig();

      const {
        razorpay_order_id,
        razorpay_payment_id,
        razorpay_signature,
      } = req.body;

      if (
        !razorpay_order_id ||
        !razorpay_payment_id ||
        !razorpay_signature
      ) {
        return res.status(400).json({
          success: false,
          message: "Payment verification details are incomplete.",
        });
      }

      const order = await ServiceOrder.findOne({
        razorpayOrderId: razorpay_order_id,
        customer: req.user._id,
      });

      if (!order) {
        return res.status(404).json({
          success: false,
          message: "Service order not found.",
        });
      }

      if (order.paymentStatus === "paid") {
        return res.json({
          success: true,
          message: "Payment has already been verified.",
          orderId: order._id,
          paymentStatus: order.paymentStatus,
          serviceStatus: order.serviceStatus,
        });
      }

      const expectedSignature = crypto
        .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
        .update(`${razorpay_order_id}|${razorpay_payment_id}`)
        .digest("hex");

      const expectedBuffer = Buffer.from(expectedSignature, "hex");
      const receivedBuffer = Buffer.from(razorpay_signature, "hex");

      if (
        expectedBuffer.length !== receivedBuffer.length ||
        !crypto.timingSafeEqual(expectedBuffer, receivedBuffer)
      ) {
        return res.status(400).json({
          success: false,
          message: "Payment signature verification failed.",
        });
      }

      const payment = await razorpay.payments.fetch(razorpay_payment_id);

      if (
        payment.order_id !== order.razorpayOrderId ||
        payment.status !== "captured" ||
        payment.amount !== Math.round(order.amount * 100) ||
        payment.currency !== "INR"
      ) {
        return res.status(400).json({
          success: false,
          message: "Payment details do not match or payment is not captured.",
        });
      }

      order.razorpayPaymentId = razorpay_payment_id;
      order.paymentStatus = "paid";
      order.paidAt = new Date();
      order.serviceStatus = "ready_to_start";

      await order.save();

      return res.status(200).json({
        success: true,
        message: "Service payment verified successfully.",
        orderId: order._id,
        paymentStatus: order.paymentStatus,
        serviceStatus: order.serviceStatus,
      });
    } catch (error) {
      console.error("Service payment verification error:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to verify service payment.",
      });
    }
  }
);

module.exports = router;
