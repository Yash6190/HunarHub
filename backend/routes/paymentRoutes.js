
const express = require("express");
const crypto = require("crypto");
const mongoose = require("mongoose");

const router = express.Router();

const razorpay = require("../config/razorpay");
const Order = require("../models/Order");
const Product = require("../models/products");

const {
  reserveInventory,
  releaseOrderInventory,
} = require("../utils/inventory");

const {
  protect,
  allowRoles,
} = require("../middleware/authMiddleware");

// ============================================
// HELPERS
// ============================================

const generateOrderNumber = () => {
  const datePart = new Date()
    .toISOString()
    .slice(0, 10)
    .replace(/-/g, "");

  const randomPart = Math.floor(
    100000 + Math.random() * 900000
  );

  return `HH-${datePart}-${randomPart}`;
};

const validateAddress = (deliveryAddress) => {
  if (!deliveryAddress) {
    return "Delivery address is required.";
  }

  const requiredFields = [
    "fullName",
    "mobile",
    "email",
    "address",
    "city",
    "state",
    "pincode",
  ];

  for (const field of requiredFields) {
    if (
      typeof deliveryAddress[field] !== "string" ||
      !deliveryAddress[field].trim()
    ) {
      return `Please provide ${field}.`;
    }
  }

  if (!/^[6-9]\d{9}$/.test(deliveryAddress.mobile.trim())) {
    return "Please provide a valid Indian mobile number.";
  }

  if (!/^\S+@\S+\.\S+$/.test(deliveryAddress.email.trim())) {
    return "Please provide a valid email address.";
  }

  if (!/^\d{6}$/.test(deliveryAddress.pincode.trim())) {
    return "Please provide a valid 6-digit PIN code.";
  }

  return null;
};

// ============================================
// BUILD ORDER ITEMS
// ============================================

const buildOrderItems = async (items) => {
  if (!Array.isArray(items) || items.length === 0) {
    throw new Error("Your cart is empty.");
  }

  const quantities = new Map();

  for (const item of items) {
    const { productId, quantity } = item;

    if (
      !mongoose.Types.ObjectId.isValid(productId) ||
      !Number.isInteger(Number(quantity)) ||
      Number(quantity) < 1 ||
      Number(quantity) > 50
    ) {
      throw new Error("Invalid product or quantity.");
    }

    const id = String(productId);

    quantities.set(
      id,
      (quantities.get(id) || 0) + Number(quantity)
    );
  }

  const orderItems = [];
  let subtotal = 0;

  for (const [productId, quantity] of quantities) {
    if (quantity > 50) {
      throw new Error("Maximum quantity per product is 50.");
    }

    const product = await Product.findOne({
      _id: productId,
      status: "approved",
    });

    if (!product) {
      throw new Error(
        "One of the products is no longer available."
      );
    }

    const itemTotal = Number(product.price) * quantity;

    if (!Number.isFinite(itemTotal) || itemTotal <= 0) {
      throw new Error("Invalid product price.");
    }

    subtotal += itemTotal;

    orderItems.push({
      product: product._id,
      maker: product.maker,
      name: product.name,
      image: product.image || "",
      price: product.price,
      quantity,
    });
  }

  return {
    orderItems,
    subtotal,
  };
};

const validateRazorpayConfig = () => {
  if (
    !process.env.RAZORPAY_KEY_ID ||
    !process.env.RAZORPAY_KEY_SECRET
  ) {
    throw new Error(
      "Razorpay configuration is missing in the backend."
    );
  }
};

// ============================================
// CREATE RAZORPAY ORDER
// POST /api/payments/create-order
// ============================================

router.post(
  "/create-order",
  protect,
  allowRoles("customer", "admin"),
  async (req, res) => {
    let reservedItems = [];

    try {
      validateRazorpayConfig();

      const { items, deliveryAddress } = req.body;

      const addressError = validateAddress(deliveryAddress);

      if (addressError) {
        return res.status(400).json({
          success: false,
          message: addressError,
        });
      }

      const cleanAddress = {
        fullName: deliveryAddress.fullName.trim(),
        mobile: deliveryAddress.mobile.trim(),
        email: deliveryAddress.email.trim().toLowerCase(),
        address: deliveryAddress.address.trim(),
        landmark: deliveryAddress.landmark?.trim() || "",
        city: deliveryAddress.city.trim(),
        state: deliveryAddress.state.trim(),
        pincode: deliveryAddress.pincode.trim(),
      };

      // Always calculate prices from database records.
      const { orderItems, subtotal } =
        await buildOrderItems(items);

      const deliveryCharge = 0;
      const totalAmount = subtotal + deliveryCharge;
      const amountInPaise = Math.round(totalAmount * 100);

      if (
        !Number.isSafeInteger(amountInPaise) ||
        amountInPaise < 100
      ) {
        return res.status(400).json({
          success: false,
          message: "The order amount must be at least ₹1.",
        });
      }

      // Reserve stock before creating the payment order.
      reservedItems = await reserveInventory(orderItems);

      const orderNumber = generateOrderNumber();

      const razorpayOrder = await razorpay.orders.create({
        amount: amountInPaise,
        currency: "INR",
        receipt: orderNumber,
        notes: {
          hunarhubOrderNumber: orderNumber,
          customerId: String(req.user._id),
        },
      });

      const order = await Order.create({
        orderNumber,
        customer: req.user._id,
        items: reservedItems,
        deliveryAddress: cleanAddress,
        subtotal,
        deliveryCharge,
        totalAmount,
        paymentMethod: "ONLINE",
        paymentStatus: "pending",
        razorpayOrderId: razorpayOrder.id,
        orderStatus: "placed",
        inventoryStatus: "reserved",
        tracking: [
          {
            status: "placed",
            message: "Your order has been received. Awaiting payment.",
            updatedBy: req.user._id,
          },
        ],
      });

      // The order now owns this reservation.
      reservedItems = [];

      return res.status(201).json({
        success: true,
        message: "Payment order created successfully.",
        orderId: order._id,
        orderNumber: order.orderNumber,
        razorpayOrderId: razorpayOrder.id,
        amount: razorpayOrder.amount,
        currency: razorpayOrder.currency,
        key: process.env.RAZORPAY_KEY_ID,
        customer: {
          name: cleanAddress.fullName,
          email: cleanAddress.email,
          contact: cleanAddress.mobile,
        },
      });
    } catch (error) {
      // Restore stock if payment/order creation failed.
      if (reservedItems.length > 0) {
        try {
          const { releaseInventory } = require("../utils/inventory");
          await releaseInventory(reservedItems);
        } catch (releaseError) {
          console.error("Stock restoration error:", releaseError);
        }
      }

      console.error("Create payment order error:", error);

      return res.status(400).json({
        success: false,
        message:
          error.message || "Unable to create payment order.",
      });
    }
  }
);

// ============================================
// VERIFY RAZORPAY PAYMENT
// POST /api/payments/verify
// ============================================

router.post(
  "/verify",
  protect,
  allowRoles("customer", "admin"),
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

      const order = await Order.findOne({
        razorpayOrderId: razorpay_order_id,
        customer: req.user._id,
        paymentMethod: "ONLINE",
      });

      if (!order) {
        return res.status(404).json({
          success: false,
          message: "Order not found.",
        });
      }

      // Idempotent response for already verified payments.
      if (order.paymentStatus === "paid") {
        return res.json({
          success: true,
          message: "Payment has already been verified.",
          orderId: order._id,
        });
      }

      if (
        order.paymentStatus !== "pending" ||
        order.inventoryStatus !== "reserved"
      ) {
        return res.status(400).json({
          success: false,
          message:
            "This order is no longer available for payment verification.",
        });
      }

      const expectedSignature = crypto
        .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
        .update(
          `${razorpay_order_id}|${razorpay_payment_id}`
        )
        .digest("hex");

      const expectedBuffer = Buffer.from(
        expectedSignature,
        "hex"
      );

      const receivedBuffer = Buffer.from(
        razorpay_signature,
        "hex"
      );

      if (
        expectedBuffer.length !== receivedBuffer.length ||
        !crypto.timingSafeEqual(
          expectedBuffer,
          receivedBuffer
        )
      ) {
        return res.status(400).json({
          success: false,
          message: "Payment signature verification failed.",
        });
      }

      const payment = await razorpay.payments.fetch(
        razorpay_payment_id
      );

      if (
        payment.order_id !== order.razorpayOrderId ||
        payment.status !== "captured" ||
        payment.amount !== Math.round(order.totalAmount * 100) ||
        payment.currency !== "INR"
      ) {
        return res.status(400).json({
          success: false,
          message:
            "Payment is not captured yet, or payment details do not match.",
        });
      }

      // Update only if this order is still pending and reserved.
      const updatedOrder = await Order.findOneAndUpdate(
        {
          _id: order._id,
          paymentStatus: "pending",
          inventoryStatus: "reserved",
        },
        {
          $set: {
            razorpayPaymentId: razorpay_payment_id,
            paymentStatus: "paid",
            inventoryStatus: "committed",
          },
        },
        {
          new: true,
        }
      );

      if (!updatedOrder) {
        const latestOrder = await Order.findById(order._id);

        if (latestOrder?.paymentStatus === "paid") {
          return res.json({
            success: true,
            message: "Payment has already been verified.",
            orderId: order._id,
          });
        }

        return res.status(409).json({
          success: false,
          message: "Order payment state has changed. Please contact support.",
        });
      }

      return res.status(200).json({
        success: true,
        message: "Payment verified successfully.",
        orderId: updatedOrder._id,
      });
    } catch (error) {
      console.error("Payment verification error:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to verify payment.",
      });
    }
  }
);

// ============================================
// RELEASE STOCK AFTER FAILED PAYMENT
// POST /api/payments/failed
// ============================================

router.post(
  "/failed",
  protect,
  allowRoles("customer", "admin"),
  async (req, res) => {
    try {
      const { razorpay_order_id } = req.body;

      if (!razorpay_order_id) {
        return res.status(400).json({
          success: false,
          message: "Razorpay order ID is required.",
        });
      }

      const order = await Order.findOne({
        razorpayOrderId: razorpay_order_id,
        customer: req.user._id,
        paymentMethod: "ONLINE",
      });

      if (!order) {
        return res.status(404).json({
          success: false,
          message: "Order not found.",
        });
      }

      if (order.paymentStatus === "paid") {
        return res.status(400).json({
          success: false,
          message: "This order has already been paid.",
        });
      }

      if (order.paymentStatus === "pending") {
        await Order.updateOne(
          {
            _id: order._id,
            paymentStatus: "pending",
          },
          {
            $set: {
              paymentStatus: "failed",
            },
          }
        );

        await releaseOrderInventory(order._id);
      }

      return res.json({
        success: true,
        message: "Failed payment recorded and stock released.",
      });
    } catch (error) {
      console.error("Failed payment error:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to process failed payment.",
      });
    }
  }
);

module.exports = router;
