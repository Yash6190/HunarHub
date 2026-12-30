
const express = require("express");
const router = express.Router();

const ServiceRequest = require("../models/ServiceRequest");
const Service = require("../models/Service");
const { protect, allowRoles } = require("../middleware/authMiddleware");
const upload = require("../middleware/uploadMiddleware");

// =====================================
// CUSTOMER: Submit a service request
// =====================================
router.post(
  "/",
  protect,
  allowRoles("customer"),
  upload.array("referenceImages", 5),
  async (req, res) => {
    try {
      const {
        serviceId,
        requirements,
        budget,
        preferredDate,
      } = req.body;

      if (!serviceId || !requirements?.trim()) {
        return res.status(400).json({
          message: "Service and requirements are required.",
        });
      }

      const service = await Service.findOne({
        _id: serviceId,
        status: "approved",
        isAvailable: true,
      });

      if (!service) {
        return res.status(404).json({
          message: "Service not found or currently unavailable.",
        });
      }

      if (service.maker.toString() === req.user._id.toString()) {
        return res.status(400).json({
          message: "You cannot request your own service.",
        });
      }

      // Store Cloudinary URLs instead of local upload paths
      const referenceImages = (req.files || []).map(
        (file) => file.path
      );

      const serviceRequest = await ServiceRequest.create({
        service: service._id,
        customer: req.user._id,
        maker: service.maker,
        requirements: requirements.trim(),
        budget:
          budget !== undefined && budget !== ""
            ? Number(budget)
            : null,
        preferredDate: preferredDate || null,
        referenceImages,
      });

      res.status(201).json({
        message: "Service request submitted successfully.",
        request: serviceRequest,
      });
    } catch (error) {
      console.error("Create service request error:", error);

      res.status(500).json({
        message: "Failed to submit service request.",
      });
    }
  }
);

// =====================================
// CUSTOMER: View own service requests
// =====================================
router.get(
  "/my",
  protect,
  allowRoles("customer"),
  async (req, res) => {
    try {
      const requests = await ServiceRequest.find({
        customer: req.user._id,
      })
        .populate(
          "service",
          "title category images startingPrice pricingType"
        )
        .populate("maker", "name storeName email")
        .sort({ createdAt: -1 });

      res.status(200).json({ requests });
    } catch (error) {
      console.error("Fetch customer requests error:", error);

      res.status(500).json({
        message: "Failed to fetch your service requests.",
      });
    }
  }
);

// =====================================
// MAKER: View incoming service requests
// =====================================
router.get(
  "/maker",
  protect,
  allowRoles("maker"),
  async (req, res) => {
    try {
      const requests = await ServiceRequest.find({
        maker: req.user._id,
      })
        .populate(
          "service",
          "title category images startingPrice pricingType"
        )
        .populate("customer", "name email")
        .sort({ createdAt: -1 });

      res.status(200).json({ requests });
    } catch (error) {
      console.error("Fetch maker requests error:", error);

      res.status(500).json({
        message: "Failed to fetch incoming requests.",
      });
    }
  }
);

// =====================================
// MAKER: Accept or reject a service request
// =====================================
router.patch(
  "/:id/respond",
  protect,
  allowRoles("maker"),
  async (req, res) => {
    try {
      const { status } = req.body;

      if (!["accepted", "rejected"].includes(status)) {
        return res.status(400).json({
          message: "Invalid response. Choose accepted or rejected.",
        });
      }

      const serviceRequest = await ServiceRequest.findOne({
        _id: req.params.id,
        maker: req.user._id,
      });

      if (!serviceRequest) {
        return res.status(404).json({
          message: "Service request not found.",
        });
      }

      if (serviceRequest.status !== "pending") {
        return res.status(400).json({
          message: "This request has already been responded to.",
        });
      }

      serviceRequest.status = status;

      await serviceRequest.save();

      res.status(200).json({
        message: `Service request ${status} successfully.`,
        request: serviceRequest,
      });
    } catch (error) {
      console.error("Respond to service request error:", error);

      res.status(500).json({
        message: "Failed to update service request.",
      });
    }
  }
);

// ============================================
// MARK SERVICE REQUEST AS COMPLETED
// PATCH /api/service-requests/:id/complete
// Maker only
// ============================================

router.patch(
  "/:id/complete",
  protect,
  allowRoles("maker"),
  async (req, res) => {
    try {
      const request = await ServiceRequest.findOne({
        _id: req.params.id,
        maker: req.user._id,
      });

      if (!request) {
        return res.status(404).json({
          success: false,
          message: "Service request not found.",
        });
      }

      if (request.status !== "accepted") {
        return res.status(400).json({
          success: false,
          message: "Only accepted service requests can be completed.",
        });
      }

      request.status = "completed";
      await request.save();

      return res.status(200).json({
        success: true,
        message: "Service marked as completed.",
        request,
      });
    } catch (error) {
      console.error("Complete service request error:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to complete service request.",
      });
    }
  }
);

module.exports = router;
