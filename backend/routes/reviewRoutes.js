
const express = require("express");
const mongoose = require("mongoose");

const router = express.Router();

const Review = require("../models/Review");
const Product = require("../models/products");
const Order = require("../models/Order");

const { protect, allowRoles } = require("../middleware/authMiddleware");

// ==========================================
// HELPER: UPDATE PRODUCT RATING
// ==========================================

async function updateProductRating(productId) {
  const result = await Review.aggregate([
    {
      $match: {
        product: new mongoose.Types.ObjectId(productId),
      },
    },
    {
      $group: {
        _id: "$product",
        averageRating: { $avg: "$rating" },
        totalReviews: { $sum: 1 },
      },
    },
  ]);

  const rating = result.length
    ? Math.round(result[0].averageRating * 10) / 10
    : 0;

  const numReviews = result.length
    ? result[0].totalReviews
    : 0;

  await Product.findByIdAndUpdate(productId, {
    rating,
    numReviews,
  });
}

// ==========================================
// GET REVIEWS FOR A PRODUCT
// GET /api/reviews/:productId
// ==========================================

router.get("/:productId", async (req, res) => {
  try {
    const { productId } = req.params;

    if (!mongoose.isValidObjectId(productId)) {
      return res.status(400).json({
        message: "Invalid product ID.",
      });
    }

    const product = await Product.findOne({
      _id: productId,
      status: "approved",
    });

    if (!product) {
      return res.status(404).json({
        message: "Product not found.",
      });
    }

    const reviews = await Review.find({
      product: productId,
    })
      .populate("customer", "name")
      .sort({ createdAt: -1 });

    res.status(200).json({
      rating: product.rating,
      numReviews: product.numReviews,
      reviews,
    });
  } catch (error) {
    console.error("GET REVIEWS ERROR:", error);

    res.status(500).json({
      message: "Unable to fetch reviews.",
    });
  }
});

// ==========================================
// CREATE A REVIEW
// POST /api/reviews/:productId
// ==========================================

router.post(
  "/:productId",
  protect,
  allowRoles("customer"),
  async (req, res) => {
    try {
      const { productId } = req.params;
      const { rating, comment = "" } = req.body;

      if (!mongoose.isValidObjectId(productId)) {
        return res.status(400).json({
          message: "Invalid product ID.",
        });
      }

      const numericRating = Number(rating);

      if (
        !Number.isInteger(numericRating) ||
        numericRating < 1 ||
        numericRating > 5
      ) {
        return res.status(400).json({
          message: "Rating must be between 1 and 5.",
        });
      }

      if (
        typeof comment !== "string" ||
        comment.trim().length > 1000
      ) {
        return res.status(400).json({
          message: "Review comment must be 1000 characters or fewer.",
        });
      }

      const product = await Product.findOne({
        _id: productId,
        status: "approved",
      });

      if (!product) {
        return res.status(404).json({
          message: "Product not found.",
        });
      }

      // Customer must have a delivered order containing this product
      const deliveredOrder = await Order.findOne({
        customer: req.user._id,
        orderStatus: "delivered",
        "items.product": productId,
      });

      if (!deliveredOrder) {
        return res.status(403).json({
          message: "You can review this product after it has been delivered to you.",
        });
      }

      const existingReview = await Review.findOne({
        product: productId,
        customer: req.user._id,
      });

      if (existingReview) {
        return res.status(409).json({
          message: "You have already reviewed this product. You can edit your existing review.",
        });
      }

      const review = await Review.create({
        product: productId,
        customer: req.user._id,
        rating: numericRating,
        comment: comment.trim(),
      });

      await updateProductRating(productId);

      const populatedReview = await Review.findById(review._id)
        .populate("customer", "name");

      const updatedProduct = await Product.findById(productId);

      res.status(201).json({
        message: "Review submitted successfully.",
        review: populatedReview,
        rating: updatedProduct.rating,
        numReviews: updatedProduct.numReviews,
      });
    } catch (error) {
      console.error("CREATE REVIEW ERROR:", error);

      if (error.code === 11000) {
        return res.status(409).json({
          message: "You have already reviewed this product.",
        });
      }

      res.status(500).json({
        message: "Unable to submit your review.",
      });
    }
  }
);

// ==========================================
// EDIT YOUR REVIEW
// PUT /api/reviews/:reviewId
// ==========================================

router.put(
  "/:reviewId",
  protect,
  allowRoles("customer"),
  async (req, res) => {
    try {
      const { reviewId } = req.params;
      const { rating, comment = "" } = req.body;

      if (!mongoose.isValidObjectId(reviewId)) {
        return res.status(400).json({
          message: "Invalid review ID.",
        });
      }

      const numericRating = Number(rating);

      if (
        !Number.isInteger(numericRating) ||
        numericRating < 1 ||
        numericRating > 5
      ) {
        return res.status(400).json({
          message: "Rating must be between 1 and 5.",
        });
      }

      if (
        typeof comment !== "string" ||
        comment.trim().length > 1000
      ) {
        return res.status(400).json({
          message: "Review comment must be 1000 characters or fewer.",
        });
      }

      const review = await Review.findOne({
        _id: reviewId,
        customer: req.user._id,
      });

      if (!review) {
        return res.status(404).json({
          message: "Review not found or access denied.",
        });
      }

      review.rating = numericRating;
      review.comment = comment.trim();

      await review.save();

      await updateProductRating(review.product);

      const updatedReview = await Review.findById(review._id)
        .populate("customer", "name");

      const updatedProduct = await Product.findById(review.product);

      res.status(200).json({
        message: "Review updated successfully.",
        review: updatedReview,
        rating: updatedProduct.rating,
        numReviews: updatedProduct.numReviews,
      });
    } catch (error) {
      console.error("UPDATE REVIEW ERROR:", error);

      res.status(500).json({
        message: "Unable to update your review.",
      });
    }
  }
);

// ==========================================
// DELETE YOUR REVIEW
// DELETE /api/reviews/:reviewId
// ==========================================

router.delete(
  "/:reviewId",
  protect,
  allowRoles("customer"),
  async (req, res) => {
    try {
      const { reviewId } = req.params;

      if (!mongoose.isValidObjectId(reviewId)) {
        return res.status(400).json({
          message: "Invalid review ID.",
        });
      }

      const review = await Review.findOne({
        _id: reviewId,
        customer: req.user._id,
      });

      if (!review) {
        return res.status(404).json({
          message: "Review not found or access denied.",
        });
      }

      const productId = review.product;

      await review.deleteOne();

      await updateProductRating(productId);

      const updatedProduct = await Product.findById(productId);

      res.status(200).json({
        message: "Review deleted successfully.",
        rating: updatedProduct.rating,
        numReviews: updatedProduct.numReviews,
      });
    } catch (error) {
      console.error("DELETE REVIEW ERROR:", error);

      res.status(500).json({
        message: "Unable to delete your review.",
      });
    }
  }
);

module.exports = router;
