
const express = require("express");
const mongoose = require("mongoose");
const router = express.Router();

const Service = require("../models/Service");
const Category = require("../models/Category");
const { protect, allowRoles } = require("../middleware/authMiddleware");
const upload = require("../middleware/uploadMiddleware");

const pricingTypes = ["fixed", "negotiable"];

// Cloudinary returns the hosted image URL in file.path
const getUploadedImages = (files = []) =>
  files.map((file) => file.path);

// Validate category and skill using the database
const validateCategoryAndSkill = async (categoryName, skillName) => {
  if (!categoryName || !skillName) {
    return {
      valid: false,
      message: "Please select a category and skill.",
    };
  }

  const category = await Category.findOne({
    name: categoryName,
    isActive: true,
  });

  if (!category) {
    return {
      valid: false,
      message: "Selected category is invalid or inactive.",
    };
  }

  if (!category.skills.includes(skillName)) {
    return {
      valid: false,
      message: "Selected skill does not belong to this category.",
    };
  }

  return { valid: true };
};

// ==========================================
// PUBLIC ROUTES
// ==========================================

// GET /api/services
// Fetch approved and available services
router.get("/", async (req, res) => {
  try {
    const services = await Service.find({
      status: "approved",
      isAvailable: true,
    })
      .populate("maker", "name makerProfile.storeName")
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      services,
    });
  } catch (error) {
    console.error("Fetch services error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to fetch services.",
    });
  }
});

// GET /api/services/:id
// Fetch one approved service
router.get("/:id", async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid service ID.",
      });
    }

    const service = await Service.findOne({
      _id: req.params.id,
      status: "approved",
    }).populate("maker", "name makerProfile.storeName");

    if (!service) {
      return res.status(404).json({
        success: false,
        message: "Service not found.",
      });
    }

    res.status(200).json({
      success: true,
      service,
    });
  } catch (error) {
    console.error("Fetch service error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to fetch service.",
    });
  }
});

// ==========================================
// MAKER ROUTES
// ==========================================

// GET /api/services/my/listings
// Maker views all their services
router.get(
  "/my/listings",
  protect,
  allowRoles("maker"),
  async (req, res) => {
    try {
      const services = await Service.find({
        maker: req.user._id,
      }).sort({ createdAt: -1 });

      res.status(200).json({
        success: true,
        services,
      });
    } catch (error) {
      console.error("Maker services error:", error);

      res.status(500).json({
        success: false,
        message: "Failed to fetch your services.",
      });
    }
  }
);

// POST /api/services
// Maker creates a service
router.post(
  "/",
  protect,
  allowRoles("maker"),
  upload.array("images", 5),
  async (req, res) => {
    try {
      const {
        title,
        category,
        skill,
        description,
        startingPrice,
        pricingType,
        estimatedDuration,
      } = req.body;

      if (
        !title?.trim() ||
        !category ||
        !skill ||
        !description?.trim() ||
        startingPrice === undefined ||
        !estimatedDuration?.trim()
      ) {
        return res.status(400).json({
          success: false,
          message: "Please complete all required service fields.",
        });
      }

      // Validate dynamic category and skill
      const categoryValidation = await validateCategoryAndSkill(
        category,
        skill
      );

      if (!categoryValidation.valid) {
        return res.status(400).json({
          success: false,
          message: categoryValidation.message,
        });
      }

      if (
        !Number.isFinite(Number(startingPrice)) ||
        Number(startingPrice) < 0
      ) {
        return res.status(400).json({
          success: false,
          message: "Please provide a valid starting price.",
        });
      }

      const selectedPricingType = pricingType || "negotiable";

      if (!pricingTypes.includes(selectedPricingType)) {
        return res.status(400).json({
          success: false,
          message: "Invalid pricing type.",
        });
      }

      const service = await Service.create({
        title: title.trim(),
        category,
        skill,
        description: description.trim(),
        startingPrice: Number(startingPrice),
        pricingType: selectedPricingType,
        estimatedDuration: estimatedDuration.trim(),

        // Cloudinary image URLs
        images: getUploadedImages(req.files),

        maker: req.user._id,
        status: "pending",
      });

      res.status(201).json({
        success: true,
        message: "Service submitted for admin approval.",
        service,
      });
    } catch (error) {
      console.error("Create service error:", error);

      res.status(500).json({
        success: false,
        message: "Unable to create service.",
      });
    }
  }
);

// PUT /api/services/:id
// Maker updates their own service
router.put(
  "/:id",
  protect,
  allowRoles("maker"),
  upload.array("images", 5),
  async (req, res) => {
    try {
      if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({
          success: false,
          message: "Invalid service ID.",
        });
      }

      const service = await Service.findOne({
        _id: req.params.id,
        maker: req.user._id,
      });

      if (!service) {
        return res.status(404).json({
          success: false,
          message: "Service not found or access denied.",
        });
      }

      const {
        title,
        category,
        skill,
        description,
        startingPrice,
        pricingType,
        estimatedDuration,
        existingImages,
      } = req.body;

      if (title !== undefined) {
        if (!title.trim()) {
          return res.status(400).json({
            success: false,
            message: "Service title cannot be empty.",
          });
        }

        service.title = title.trim();
      }

      // Validate category and skill together
      if (category !== undefined || skill !== undefined) {
        const updatedCategory = category ?? service.category;
        const updatedSkill = skill ?? service.skill;

        const categoryValidation = await validateCategoryAndSkill(
          updatedCategory,
          updatedSkill
        );

        if (!categoryValidation.valid) {
          return res.status(400).json({
            success: false,
            message: categoryValidation.message,
          });
        }

        service.category = updatedCategory;
        service.skill = updatedSkill;
      }

      if (description !== undefined) {
        if (!description.trim()) {
          return res.status(400).json({
            success: false,
            message: "Description cannot be empty.",
          });
        }

        service.description = description.trim();
      }

      if (startingPrice !== undefined) {
        if (
          !Number.isFinite(Number(startingPrice)) ||
          Number(startingPrice) < 0
        ) {
          return res.status(400).json({
            success: false,
            message: "Please provide a valid starting price.",
          });
        }

        service.startingPrice = Number(startingPrice);
      }

      if (pricingType !== undefined) {
        if (!pricingTypes.includes(pricingType)) {
          return res.status(400).json({
            success: false,
            message: "Invalid pricing type.",
          });
        }

        service.pricingType = pricingType;
      }

      if (estimatedDuration !== undefined) {
        if (!estimatedDuration.trim()) {
          return res.status(400).json({
            success: false,
            message: "Estimated duration cannot be empty.",
          });
        }

        service.estimatedDuration = estimatedDuration.trim();
      }

      // Keep selected existing images and add newly uploaded images.
      let retainedImages = service.images;

      if (existingImages !== undefined) {
        try {
          retainedImages = JSON.parse(existingImages);

          if (
            !Array.isArray(retainedImages) ||
            !retainedImages.every((image) =>
              service.images.includes(image)
            )
          ) {
            return res.status(400).json({
              success: false,
              message: "Invalid existing images selection.",
            });
          }
        } catch {
          return res.status(400).json({
            success: false,
            message: "Invalid existing images format.",
          });
        }
      }

      // Newly uploaded Cloudinary URLs
      const newImages = getUploadedImages(req.files);
      const updatedImages = [...retainedImages, ...newImages];

      if (updatedImages.length > 5) {
        return res.status(400).json({
          success: false,
          message: "A service can have a maximum of 5 images.",
        });
      }

      service.images = updatedImages;

      // Updated services require admin approval again.
      service.status = "pending";
      service.approvedAt = null;
      service.rejectionReason = "";

      await service.save();

      res.status(200).json({
        success: true,
        message: "Service updated and submitted for approval.",
        service,
      });
    } catch (error) {
      console.error("Update service error:", error);

      res.status(500).json({
        success: false,
        message: "Failed to update service.",
      });
    }
  }
);

// PATCH /api/services/:id/availability
// Maker changes service availability
router.patch(
  "/:id/availability",
  protect,
  allowRoles("maker"),
  async (req, res) => {
    try {
      if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({
          success: false,
          message: "Invalid service ID.",
        });
      }

      if (typeof req.body.isAvailable !== "boolean") {
        return res.status(400).json({
          success: false,
          message: "isAvailable must be true or false.",
        });
      }

      const service = await Service.findOneAndUpdate(
        {
          _id: req.params.id,
          maker: req.user._id,
        },
        {
          isAvailable: req.body.isAvailable,
        },
        {
          new: true,
          runValidators: true,
        }
      );

      if (!service) {
        return res.status(404).json({
          success: false,
          message: "Service not found or access denied.",
        });
      }

      res.status(200).json({
        success: true,
        message: "Service availability updated.",
        service,
      });
    } catch (error) {
      console.error("Availability update error:", error);

      res.status(500).json({
        success: false,
        message: "Failed to update availability.",
      });
    }
  }
);

// DELETE /api/services/:id
// Maker deletes their own service
router.delete(
  "/:id",
  protect,
  allowRoles("maker"),
  async (req, res) => {
    try {
      if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({
          success: false,
          message: "Invalid service ID.",
        });
      }

      const service = await Service.findOneAndDelete({
        _id: req.params.id,
        maker: req.user._id,
      });

      if (!service) {
        return res.status(404).json({
          success: false,
          message: "Service not found or access denied.",
        });
      }

      res.status(200).json({
        success: true,
        message: "Service deleted successfully.",
      });
    } catch (error) {
      console.error("Delete service error:", error);

      res.status(500).json({
        success: false,
        message: "Failed to delete service.",
      });
    }
  }
);

// ==========================================
// ADMIN ROUTES
// ==========================================

// GET /api/services/admin/all
router.get(
  "/admin/all",
  protect,
  allowRoles("admin"),
  async (req, res) => {
    try {
      const services = await Service.find()
        .populate("maker", "name email mobile makerProfile")
        .sort({ createdAt: -1 });

      res.status(200).json({
        success: true,
        services,
      });
    } catch (error) {
      console.error("Admin services error:", error);

      res.status(500).json({
        success: false,
        message: "Failed to fetch services.",
      });
    }
  }
);

// GET /api/services/admin/pending
router.get(
  "/admin/pending",
  protect,
  allowRoles("admin"),
  async (req, res) => {
    try {
      const services = await Service.find({
        status: "pending",
      })
        .populate("maker", "name email mobile makerProfile")
        .sort({ createdAt: -1 });

      res.status(200).json({
        success: true,
        services,
      });
    } catch (error) {
      console.error("Pending services error:", error);

      res.status(500).json({
        success: false,
        message: "Failed to fetch pending services.",
      });
    }
  }
);

// PATCH /api/services/admin/:id/approve
router.patch(
  "/admin/:id/approve",
  protect,
  allowRoles("admin"),
  async (req, res) => {
    try {
      const service = await Service.findById(req.params.id);

      if (!service) {
        return res.status(404).json({
          success: false,
          message: "Service not found.",
        });
      }

      service.status = "approved";
      service.approvedAt = new Date();
      service.rejectionReason = "";

      await service.save();

      res.status(200).json({
        success: true,
        message: "Service approved successfully.",
        service,
      });
    } catch (error) {
      console.error("Approve service error:", error);

      res.status(400).json({
        success: false,
        message: "Failed to approve service.",
      });
    }
  }
);

// PATCH /api/services/admin/:id/reject
router.patch(
  "/admin/:id/reject",
  protect,
  allowRoles("admin"),
  async (req, res) => {
    try {
      const reason = req.body.reason?.trim();

      if (!reason) {
        return res.status(400).json({
          success: false,
          message: "Please provide a rejection reason.",
        });
      }

      const service = await Service.findById(req.params.id);

      if (!service) {
        return res.status(404).json({
          success: false,
          message: "Service not found.",
        });
      }

      service.status = "rejected";
      service.approvedAt = null;
      service.rejectionReason = reason;

      await service.save();

      res.status(200).json({
        success: true,
        message: "Service rejected successfully.",
        service,
      });
    } catch (error) {
      console.error("Reject service error:", error);

      res.status(400).json({
        success: false,
        message: "Failed to reject service.",
      });
    }
  }
);

module.exports = router;
