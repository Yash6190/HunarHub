
const express = require("express");
const mongoose = require("mongoose");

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

const router = express.Router();

// ============================================
// CONSTANTS
// ============================================

const ORDER_STATUSES = [
  "placed",
  "confirmed",
  "processing",
  "shipped",
  "out_for_delivery",
  "delivered",
  "cancelled",
];

const STATUS_MESSAGES = {
  placed: "Your order has been received.",
  confirmed: "Your order has been confirmed.",
  processing: "Your order is being prepared.",
  shipped: "Your order has been shipped.",
  out_for_delivery: "Your order is out for delivery.",
  delivered: "Your order has been delivered.",
  cancelled: "Your order has been cancelled.",
};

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

const populateOrder = (query) =>
  query
    .populate("customer", "name email mobile")
    .populate("items.product", "name profession skill image stock")
    .populate("items.maker", "name email mobile makerProfile.storeName");

// ============================================
// BUILD ORDER ITEMS FROM DATABASE
// ============================================

const buildOrderItems = async (items) => {
  if (!Array.isArray(items) || items.length === 0) {
    throw new Error("Your cart is empty.");
  }

  // Combine duplicate product IDs in the cart.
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

    orderItems.push({
      product: product._id,
      maker: product.maker,
      name: product.name,
      image: product.image || "",
      price: product.price,
      quantity,
    });
  }

  return orderItems;
};

// ============================================
// PLACE COD ORDER
// POST /api/orders
// ============================================

router.post(
  "/",
  protect,
  allowRoles("customer", "admin"),
  async (req, res) => {
    let reservedItems = [];

    try {
      const {
        items,
        deliveryAddress,
        paymentMethod = "COD",
      } = req.body;

      if (!deliveryAddress) {
        return res.status(400).json({
          message: "Delivery address is required.",
        });
      }

      if (paymentMethod !== "COD") {
        return res.status(400).json({
          message: "Please use online checkout for online payments.",
        });
      }

      const cleanAddress = {
        fullName: deliveryAddress.fullName?.trim(),
        mobile: deliveryAddress.mobile?.trim(),
        email: deliveryAddress.email?.trim().toLowerCase(),
        address: deliveryAddress.address?.trim(),
        landmark: deliveryAddress.landmark?.trim() || "",
        city: deliveryAddress.city?.trim(),
        state: deliveryAddress.state?.trim(),
        pincode: deliveryAddress.pincode?.trim(),
      };

      const {
        fullName,
        mobile,
        email,
        address,
        city,
        state,
        pincode,
      } = cleanAddress;

      if (
        !fullName ||
        !mobile ||
        !email ||
        !address ||
        !city ||
        !state ||
        !pincode
      ) {
        return res.status(400).json({
          message: "Please provide all required delivery details.",
        });
      }

      if (!/^[6-9]\d{9}$/.test(mobile)) {
        return res.status(400).json({
          message: "Please provide a valid Indian mobile number.",
        });
      }

      if (!/^\S+@\S+\.\S+$/.test(email)) {
        return res.status(400).json({
          message: "Please provide a valid email address.",
        });
      }

      if (!/^\d{6}$/.test(pincode)) {
        return res.status(400).json({
          message: "Please provide a valid 6-digit PIN code.",
        });
      }

      const orderItems = await buildOrderItems(items);

      const subtotal = orderItems.reduce(
        (total, item) =>
          total + Number(item.price) * item.quantity,
        0
      );

      // Reserve stock before creating the order.
      reservedItems = await reserveInventory(orderItems);

      const order = await Order.create({
        orderNumber: generateOrderNumber(),
        customer: req.user._id,
        items: reservedItems,
        deliveryAddress: cleanAddress,
        subtotal,
        deliveryCharge: 0,
        totalAmount: subtotal,
        paymentMethod: "COD",
        paymentStatus: "pending",
        orderStatus: "placed",
        inventoryStatus: "committed",
        tracking: [
          {
            status: "placed",
            message: STATUS_MESSAGES.placed,
            updatedBy: req.user._id,
          },
        ],
      });
      reservedItems = [];
      const savedOrder = await populateOrder(
        Order.findById(order._id)
      );

      return res.status(201).json({
        success: true,
        message: "Your order has been placed successfully.",
        order: savedOrder,
      });
    } catch (error) {
      // If order creation fails, restore reserved quantities.
      if (reservedItems.length > 0) {
        try {
          const { releaseInventory } = require("../utils/inventory");
          await releaseInventory(reservedItems);
        } catch (releaseError) {
          console.error("Stock restoration error:", releaseError);
        }
      }

      console.error("Place order error:", error);

      return res.status(400).json({
        message: error.message || "Unable to place your order.",
      });
    }
  }
);

// ============================================
// CUSTOMER: MY ORDERS
// GET /api/orders/my
// ============================================

router.get(
  "/my",
  protect,
  allowRoles("customer", "admin"),
  async (req, res) => {
    try {
      const orders = await populateOrder(
        Order.find({
          customer: req.user._id,
        }).sort({ createdAt: -1 })
      );

      return res.json({
        success: true,
        count: orders.length,
        orders,
      });
    } catch (error) {
      console.error("My orders error:", error);

      return res.status(500).json({
        message: "Unable to fetch your orders.",
      });
    }
  }
);

// ============================================
// CUSTOMER: ORDER DETAILS
// GET /api/orders/my/:id
// ============================================

router.get(
  "/my/:id",
  protect,
  allowRoles("customer", "admin"),
  async (req, res) => {
    try {
      if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res.status(400).json({
          message: "Invalid order ID.",
        });
      }

      const order = await populateOrder(
        Order.findOne({
          _id: req.params.id,
          customer: req.user._id,
        })
      );

      if (!order) {
        return res.status(404).json({
          message: "Order not found.",
        });
      }

      return res.json({
        success: true,
        order,
      });
    } catch (error) {
      console.error("Order details error:", error);

      return res.status(500).json({
        message: "Unable to fetch order details.",
      });
    }
  }
);

// ============================================
// ADMIN: ALL ORDERS
// GET /api/orders/admin/all
// ============================================

router.get(
  "/admin/all",
  protect,
  allowRoles("admin"),
  async (req, res) => {
    try {
      const { status, search } = req.query;
      const filter = {};

      if (status && ORDER_STATUSES.includes(status)) {
        filter.orderStatus = status;
      }

      let orders = await populateOrder(
        Order.find(filter).sort({ createdAt: -1 })
      );

      if (search) {
        const term = search.trim().toLowerCase();

        orders = orders.filter((order) =>
          order.orderNumber?.toLowerCase().includes(term) ||
          order.customer?.name?.toLowerCase().includes(term) ||
          order.customer?.email?.toLowerCase().includes(term) ||
          order.deliveryAddress?.mobile?.includes(term)
        );
      }

      return res.json({
        success: true,
        count: orders.length,
        orders,
      });
    } catch (error) {
      console.error("Admin orders error:", error);

      return res.status(500).json({
        message: "Unable to fetch order records.",
      });
    }
  }
);

// ============================================
// ADMIN: ORDER DETAILS
// GET /api/orders/admin/:id
// ============================================

router.get(
  "/admin/:id",
  protect,
  allowRoles("admin"),
  async (req, res) => {
    try {
      if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res.status(400).json({
          message: "Invalid order ID.",
        });
      }

      const order = await populateOrder(
        Order.findById(req.params.id)
      );

      if (!order) {
        return res.status(404).json({
          message: "Order not found.",
        });
      }

      return res.json({
        success: true,
        order,
      });
    } catch (error) {
      console.error("Admin order details error:", error);

      return res.status(500).json({
        message: "Unable to fetch order details.",
      });
    }
  }
);

// ============================================
// ADMIN: UPDATE ORDER STATUS
// PATCH /api/orders/admin/:id/status
// ============================================

router.patch(
  "/admin/:id/status",
  protect,
  allowRoles("admin"),
  async (req, res) => {
    try {
      const { status, message } = req.body;

      if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res.status(400).json({
          message: "Invalid order ID.",
        });
      }

      if (!ORDER_STATUSES.includes(status)) {
        return res.status(400).json({
          message: "Invalid order status.",
        });
      }

      const order = await Order.findById(req.params.id);

      if (!order) {
        return res.status(404).json({
          message: "Order not found.",
        });
      }

      if (
        ["delivered", "cancelled"].includes(order.orderStatus) &&
        order.orderStatus !== status
      ) {
        return res.status(400).json({
          message: "This order is already completed or cancelled.",
        });
      }

      // Do not allow an unpaid online order to progress.
      if (
        order.paymentMethod === "ONLINE" &&
        order.paymentStatus !== "paid" &&
        status !== "cancelled"
      ) {
        return res.status(400).json({
          message: "Payment must be completed before processing this order.",
        });
      }

      const currentIndex = ORDER_STATUSES.indexOf(order.orderStatus);
      const nextIndex = ORDER_STATUSES.indexOf(status);

      if (
        status !== "cancelled" &&
        nextIndex < currentIndex
      ) {
        return res.status(400).json({
          message: "Order status cannot move backwards.",
        });
      }

      if (status === "cancelled") {
        await releaseOrderInventory(order._id);
      }

      order.orderStatus = status;

      order.tracking.push({
        status,
        message:
          typeof message === "string" && message.trim()
            ? message.trim()
            : STATUS_MESSAGES[status],
        updatedBy: req.user._id,
      });

      await order.save();

      const updatedOrder = await populateOrder(
        Order.findById(order._id)
      );

      return res.json({
        success: true,
        message: "Order status updated successfully.",
        order: updatedOrder,
      });
    } catch (error) {
      console.error("Update order status error:", error);

      return res.status(500).json({
        message: "Unable to update order status.",
      });
    }
  }
);

// ============================================
// MAKER: RECEIVED ORDERS
// GET /api/orders/maker/received
// ============================================

router.get(
  "/maker/received",
  protect,
  allowRoles("maker"),
  async (req, res) => {
    try {
      const orders = await populateOrder(
        Order.find({
          "items.maker": req.user._id,
        }).sort({ createdAt: -1 })
      );

      const makerOrders = orders.map((order) => {
        const orderData = order.toObject();

        const makerItems = orderData.items.filter(
          (item) =>
            String(item.maker?._id || item.maker) ===
            String(req.user._id)
        );

        const makerSubtotal = makerItems.reduce(
          (total, item) =>
            total + item.price * item.quantity,
          0
        );

        return {
          ...orderData,
          items: makerItems,
          makerSubtotal,
        };
      });

      return res.json({
        count: makerOrders.length,
        orders: makerOrders,
      });
    } catch (error) {
      console.error("Maker received orders error:", error);

      return res.status(500).json({
        message: "Unable to fetch received orders.",
      });
    }
  }
);

module.exports = router;
