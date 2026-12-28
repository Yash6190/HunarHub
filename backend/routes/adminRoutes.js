
const express = require("express");
const router = express.Router();

const User = require("../models/User");
const Product = require("../models/products");
const ServiceOrder = require("../models/ServiceOrder");
const ServiceRequest = require("../models/ServiceRequest");
const { protect, allowRoles } = require("../middleware/authMiddleware");

// All routes in this file require admin authentication
router.use(protect, allowRoles("admin"));

// GET /api/admin/stats
// Dashboard statistics
router.get("/stats", async (req, res) => {
  try {
    const [
      totalSellers,
      totalProducts,
      pendingProducts,
      approvedProducts,
      rejectedProducts,
    ] = await Promise.all([
      User.countDocuments({ role: "maker" }),
      Product.countDocuments(),
      Product.countDocuments({ status: "pending" }),
      Product.countDocuments({ status: "approved" }),
      Product.countDocuments({ status: "rejected" }),
    ]);

    res.json({
      totalSellers,
      totalProducts,
      pendingProducts,
      approvedProducts,
      rejectedProducts,
    });
  } catch (error) {
    console.error("Admin stats error:", error);
    res.status(500).json({
      message: "Failed to load dashboard statistics.",
    });
  }
});

// GET /api/admin/sellers
// Get all registered makers
router.get("/sellers", async (req, res) => {
  try {
    const sellers = await User.find({ role: "maker" })
      .select("-password")
      .sort({ createdAt: -1 })
      .lean();

    const sellersWithProductCount = await Promise.all(
      sellers.map(async (seller) => {
        const productCount = await Product.countDocuments({
          maker: seller._id,
        });

        return {
          ...seller,
          productCount,
        };
      })
    );

    res.json({ sellers: sellersWithProductCount });
  } catch (error) {
    console.error("Get sellers error:", error);
    res.status(500).json({
      message: "Failed to fetch sellers.",
    });
  }
});

// GET /api/admin/sellers/:id
// Get one seller and their listings
router.get("/sellers/:id", async (req, res) => {
  try {
    const seller = await User.findOne({
      _id: req.params.id,
      role: "maker",
    }).select("-password");

    if (!seller) {
      return res.status(404).json({
        message: "Seller not found.",
      });
    }

    const products = await Product.find({ maker: seller._id })
      .sort({ createdAt: -1 });

    res.json({ seller, products });
  } catch (error) {
    console.error("Get seller details error:", error);
    res.status(500).json({
      message: "Failed to fetch seller details.",
    });
  }
});

// PATCH /api/admin/sellers/:id/verify
// Verify or unverify a maker
router.patch("/sellers/:id/verify", async (req, res) => {
  try {
    const seller = await User.findOne({
      _id: req.params.id,
      role: "maker",
    });

    if (!seller) {
      return res.status(404).json({
        message: "Seller not found.",
      });
    }

    seller.makerProfile.isVerified = !seller.makerProfile.isVerified;
    await seller.save();

    res.json({
      message: seller.makerProfile.isVerified
        ? "Seller verified successfully."
        : "Seller verification removed.",
      seller,
    });
  } catch (error) {
    console.error("Verify seller error:", error);
    res.status(500).json({
      message: "Failed to update seller verification.",
    });
  }
});

// GET /api/admin/service-orders
// Get all service orders for admin monitoring
router.get("/service-orders", async (req, res) => {
  try {
    const orders = await ServiceOrder.find()
      .populate("service", "title category images")
      .populate("customer", "name email")
      .populate("maker", "name email")
      .populate(
        "serviceRequest",
        "requirements preferredDate budget referenceImages status"
      )
      .sort({ createdAt: -1 });

    res.json({
      orders,
    });
  } catch (error) {
    console.error("Get service orders error:", error);
    res.status(500).json({
      message: "Failed to fetch service orders.",
    });
  }
});

// GET /api/admin/service-requests
// Get all customer service requests for admin monitoring
router.get("/service-requests", async (req, res) => {
  try {
    const requests = await ServiceRequest.find()
      .populate("service", "title category images startingPrice")
      .populate("customer", "name email")
      .populate("maker", "name email")
      .sort({ createdAt: -1 });

    res.json({ requests });
  } catch (error) {
    console.error("Get service requests error:", error);
    res.status(500).json({
      message: "Failed to fetch service requests.",
    });
  }
});

module.exports = router;
