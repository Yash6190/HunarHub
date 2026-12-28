
const express = require("express");
const router = express.Router();

const Product = require("../models/products");
const Order = require("../models/Order");

const { protect, allowRoles } = require("../middleware/authMiddleware");
const upload = require("../middleware/uploadMiddleware");

const escapeRegex = (value) =>
  String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const validateStock = (stock) => {
  const value = Number(stock);

  return (
    Number.isInteger(value) &&
    value >= 0
  );
};

// ==========================================
// PUBLIC ROUTES
// ==========================================

router.get("/", async (req, res) => {
  try {
    const { profession, category, skill, location } = req.query;

    const filters = {
      status: "approved",
    };

    const selectedCategory = profession || category;

    if (selectedCategory) {
      filters.profession = {
        $regex: `^${escapeRegex(selectedCategory.trim())}$`,
        $options: "i",
      };
    }

    if (skill) {
      filters.skill = {
        $regex: escapeRegex(skill.trim()),
        $options: "i",
      };
    }

    if (location) {
      filters.location = {
        $regex: escapeRegex(location.trim()),
        $options: "i",
      };
    }

    const products = await Product.find(filters)
      .populate("maker", "name mobile makerProfile.storeName")
      .sort({ createdAt: -1 });

    res.status(200).json(products);
  } catch (error) {
    console.error("Fetch products error:", error);

    res.status(500).json({
      message: "Failed to fetch products",
    });
  }
});

router.get("/:id", async (req, res) => {
  try {
    const product = await Product.findOne({
      _id: req.params.id,
      status: "approved",
    }).populate("maker", "name mobile makerProfile.storeName");

    if (!product) {
      return res.status(404).json({
        message: "Product not found",
      });
    }

    res.status(200).json(product);
  } catch (error) {
    res.status(400).json({
      message: "Invalid product ID",
    });
  }
});

// ==========================================
// MAKER ROUTES
// ==========================================

// CREATE PRODUCT

router.post(
  "/",
  protect,
  allowRoles("maker"),
  upload.single("image"),
  async (req, res) => {
    try {
      const {
        name,
        profession,
        skill,
        location,
        price,
        description,
        stock,
      } = req.body;

      if (
        stock === undefined ||
        stock === "" ||
        !validateStock(stock)
      ) {
        return res.status(400).json({
          message: "Stock must be a non-negative whole number.",
        });
      }

      if (
        !name ||
        !profession ||
        !skill ||
        !location ||
        price === undefined ||
        Number(price) < 0
      ) {
        return res.status(400).json({
          message: "Please provide valid product details.",
        });
      }

      const product = await Product.create({
        name,
        profession,
        skill,
        location,
        price: Number(price),
        description,
        stock: Number(stock),
        trackInventory: true,
        image: req.file
          ? `/uploads/${req.file.filename}`
          : "",
        maker: req.user._id,
        status: "pending",
      });

      res.status(201).json({
        message: "Product submitted for approval.",
        product,
      });
    } catch (error) {
      console.error("Product creation error:", error);

      res.status(500).json({
        message: "Unable to create product.",
      });
    }
  }
);

// MAKER LISTINGS

router.get(
  "/my/listings",
  protect,
  allowRoles("maker"),
  async (req, res) => {
    try {
      const products = await Product.find({
        maker: req.user._id,
      }).sort({ createdAt: -1 });

      res.status(200).json(products);
    } catch (error) {
      console.error("Fetch maker listings error:", error);

      res.status(500).json({
        message: "Failed to fetch your listings",
      });
    }
  }
);

// UPDATE PRODUCT

router.put(
  "/:id",
  protect,
  allowRoles("maker"),
  async (req, res) => {
    try {
      const product = await Product.findOne({
        _id: req.params.id,
        maker: req.user._id,
      });

      if (!product) {
        return res.status(404).json({
          message: "Product not found or access denied",
        });
      }

      if (
        req.body.stock !== undefined &&
        !validateStock(req.body.stock)
      ) {
        return res.status(400).json({
          message: "Stock must be a non-negative whole number.",
        });
      }

      const allowedFields = [
        "name",
        "profession",
        "skill",
        "location",
        "price",
        "image",
        "description",
        "stock",
      ];

      allowedFields.forEach((field) => {
        if (req.body[field] !== undefined) {
          product[field] =
            field === "stock"
              ? Number(req.body[field])
              : req.body[field];
        }
      });

      product.trackInventory = true;

      product.status = "pending";
      product.approvedAt = null;
      product.rejectionReason = "";

      await product.save();

      res.status(200).json({
        message: "Product updated and submitted for approval",
        product,
      });
    } catch (error) {
      console.error("Product update error:", error);

      res.status(400).json({
        message: "Failed to update product",
        error: error.message,
      });
    }
  }
);

// DELETE PRODUCT

router.delete(
  "/:id",
  protect,
  allowRoles("maker"),
  async (req, res) => {
    try {
      const product = await Product.findOneAndDelete({
        _id: req.params.id,
        maker: req.user._id,
      });

      if (!product) {
        return res.status(404).json({
          message: "Product not found or access denied",
        });
      }

      res.status(200).json({
        message: "Product deleted successfully",
      });
    } catch (error) {
      console.error("Product deletion error:", error);

      res.status(400).json({
        message: "Failed to delete product",
      });
    }
  }
);

// ==========================================
// MAKER ORDER ROUTES
// ==========================================

router.get(
  "/maker/my",
  protect,
  allowRoles("maker"),
  async (req, res) => {
    try {
      const orders = await Order.find({
        "items.maker": req.user._id,
      })
        .populate("customer", "name email mobile")
        .sort({ createdAt: -1 })
        .lean();

      const makerOrders = orders.map((order) => {
        const makerItems = (order.items || []).filter(
          (item) =>
            String(item.maker) === String(req.user._id)
        );

        const makerSubtotal = makerItems.reduce(
          (total, item) =>
            total +
            Number(item.price) * Number(item.quantity),
          0
        );

        return {
          ...order,
          items: makerItems,
          makerSubtotal,
        };
      });

      res.status(200).json({
        success: true,
        orders: makerOrders,
      });
    } catch (error) {
      console.error("Maker orders error:", error);

      res.status(500).json({
        message: "Unable to fetch your orders.",
      });
    }
  }
);

// ==========================================
// ADMIN ROUTES
// ==========================================

router.get(
  "/admin/all",
  protect,
  allowRoles("admin"),
  async (req, res) => {
    try {
      const products = await Product.find()
        .populate("maker", "name email mobile makerProfile")
        .sort({ createdAt: -1 });

      res.status(200).json(products);
    } catch (error) {
      console.error("Admin products error:", error);

      res.status(500).json({
        message: "Failed to fetch products",
      });
    }
  }
);

router.get(
  "/admin/pending",
  protect,
  allowRoles("admin"),
  async (req, res) => {
    try {
      const products = await Product.find({
        $or: [
          { status: "pending" },
          { status: { $exists: false } },
        ],
      })
        .populate("maker", "name email mobile makerProfile")
        .sort({ createdAt: -1 });

      res.status(200).json({
        success: true,
        products,
      });
    } catch (error) {
      console.error("Pending products error:", error);

      res.status(500).json({
        message: "Failed to fetch pending products.",
      });
    }
  }
);

router.patch(
  "/admin/:id/approve",
  protect,
  allowRoles("admin"),
  async (req, res) => {
    try {
      const product = await Product.findById(req.params.id);

      if (!product) {
        return res.status(404).json({
          message: "Product not found",
        });
      }

      product.status = "approved";
      product.approvedAt = new Date();
      product.rejectionReason = "";

      await product.save();

      res.status(200).json({
        message: "Product approved successfully",
        product,
      });
    } catch (error) {
      console.error("Approve product error:", error);

      res.status(400).json({
        message: "Failed to approve product",
      });
    }
  }
);

router.delete(
  "/admin/:id",
  protect,
  allowRoles("admin"),
  async (req, res) => {
    try {
      const product = await Product.findById(req.params.id);

      if (!product) {
        return res.status(404).json({
          message: "Product not found.",
        });
      }

      await product.deleteOne();

      res.status(200).json({
        success: true,
        message: "Product deleted successfully.",
      });
    } catch (error) {
      console.error("Admin delete product error:", error);

      res.status(500).json({
        message: "Failed to delete product.",
      });
    }
  }
);

router.patch(
  "/admin/:id/reject",
  protect,
  allowRoles("admin"),
  async (req, res) => {
    try {
      const { reason } = req.body;

      if (!reason || !reason.trim()) {
        return res.status(400).json({
          message: "Please provide a rejection reason",
        });
      }

      const product = await Product.findById(req.params.id);

      if (!product) {
        return res.status(404).json({
          message: "Product not found",
        });
      }

      product.status = "rejected";
      product.approvedAt = null;
      product.rejectionReason = reason.trim();

      await product.save();

      res.status(200).json({
        message: "Product rejected successfully",
        product,
      });
    } catch (error) {
      console.error("Reject product error:", error);

      res.status(400).json({
        message: "Failed to reject product",
      });
    }
  }
);

module.exports = router;
