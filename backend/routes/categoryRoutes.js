
const express = require("express");
const router = express.Router();

const Category = require("../models/Category");
const { protect, allowRoles } = require("../middleware/authMiddleware");

// GET /api/categories/active
// Public: Get active categories for maker forms and customer filters
router.get("/active", async (req, res) => {
  try {
    const categories = await Category.find({ isActive: true })
      .select("name description skills")
      .sort({ name: 1 });

    res.json({ categories });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});
// All category management routes require admin authentication
router.use(protect, allowRoles("admin"));

// GET /api/categories
// Get all categories
router.get("/", async (req, res) => {
  try {
    const categories = await Category.find().sort({ name: 1 });

    res.json({ categories });
  } catch (error) {
    console.error("Get categories error:", error);
    res.status(500).json({
      message: "Failed to fetch categories.",
    });
  }
});

// POST /api/categories
// Create a category
router.post("/", async (req, res) => {
  try {
    const { name, description, skills } = req.body;

    if (!name?.trim()) {
      return res.status(400).json({
        message: "Category name is required.",
      });
    }

    const existingCategory = await Category.findOne({
      name: { $regex: `^${name.trim()}$`, $options: "i" },
    });

    if (existingCategory) {
      return res.status(400).json({
        message: "This category already exists.",
      });
    }

    const category = await Category.create({
      name: name.trim(),
      description: description?.trim() || "",
      skills: Array.isArray(skills)
        ? [...new Set(skills.map((skill) => skill.trim()).filter(Boolean))]
        : [],
    });

    res.status(201).json({
      message: "Category created successfully.",
      category,
    });
  } catch (error) {
    console.error("Create category error:", error);
    res.status(500).json({
      message: "Failed to create category.",
    });
  }
});

// PUT /api/categories/:id
// Update category details and skills
router.put("/:id", async (req, res) => {
  try {
    const { name, description, skills } = req.body;

    const category = await Category.findById(req.params.id);

    if (!category) {
      return res.status(404).json({
        message: "Category not found.",
      });
    }

    if (name !== undefined) {
      if (!name.trim()) {
        return res.status(400).json({
          message: "Category name cannot be empty.",
        });
      }

      const duplicate = await Category.findOne({
        _id: { $ne: category._id },
        name: { $regex: `^${name.trim()}$`, $options: "i" },
      });

      if (duplicate) {
        return res.status(400).json({
          message: "Another category already uses this name.",
        });
      }

      category.name = name.trim();
    }

    if (description !== undefined) {
      category.description = description.trim();
    }

    if (skills !== undefined) {
      if (!Array.isArray(skills)) {
        return res.status(400).json({
          message: "Skills must be an array.",
        });
      }

      category.skills = [
        ...new Set(
          skills
            .filter((skill) => typeof skill === "string")
            .map((skill) => skill.trim())
            .filter(Boolean)
        ),
      ];
    }

    await category.save();

    res.json({
      message: "Category updated successfully.",
      category,
    });
  } catch (error) {
    console.error("Update category error:", error);
    res.status(500).json({
      message: "Failed to update category.",
    });
  }
});

// PATCH /api/categories/:id/status
// Activate or deactivate a category
router.patch("/:id/status", async (req, res) => {
  try {
    const { isActive } = req.body;

    if (typeof isActive !== "boolean") {
      return res.status(400).json({
        message: "A valid category status is required.",
      });
    }

    const category = await Category.findByIdAndUpdate(
      req.params.id,
      { isActive },
      { new: true, runValidators: true }
    );

    if (!category) {
      return res.status(404).json({
        message: "Category not found.",
      });
    }

    res.json({
      message: `Category ${isActive ? "activated" : "deactivated"} successfully.`,
      category,
    });
  } catch (error) {
    console.error("Update category status error:", error);
    res.status(500).json({
      message: "Failed to update category status.",
    });
  }
});

module.exports = router;
