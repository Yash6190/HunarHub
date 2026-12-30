
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const path = require("path");
require("dotenv").config();

// Routes
const authRoutes = require("./routes/authRoutes");
const productRoutes = require("./routes/productRoutes");
const adminRoutes = require("./routes/adminRoutes");
const orderRoutes = require("./routes/orderRoutes");
const reviewRoutes = require("./routes/reviewRoutes");
const paymentRoutes = require("./routes/paymentRoutes");
const serviceRoutes = require("./routes/serviceRoutes");
const serviceOrderRoutes = require("./routes/serviceOrderRoutes");
const serviceRequestRoutes = require("./routes/serviceRequestRoutes");
const categoryRoutes = require("./routes/categoryRoutes");

const app = express();

const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// Temporary local image support
// Keeps existing local images accessible during migration.
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// API Routes
app.use("/api/auth", authRoutes);
app.use("/api/products", productRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/reviews", reviewRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/services", serviceRoutes);
app.use("/api/service-requests", serviceRequestRoutes);
app.use("/api/service-orders", serviceOrderRoutes);
app.use("/api/categories", categoryRoutes);

// Home Route
app.get("/", (req, res) => {
  res.send("HunarHub API is running");
});

// Start Server
const startServer = async () => {
  try {
    // Check required environment variables
    if (!process.env.MONGO_URI) {
      throw new Error("MONGO_URI is missing from your .env file");
    }

    if (!process.env.CLOUDINARY_URL) {
      throw new Error("CLOUDINARY_URL is missing from your .env file");
    }

    // Connect MongoDB
    await mongoose.connect(process.env.MONGO_URI);

    console.log("================================");
    console.log("MongoDB Connected Successfully");
    console.log("Database:", mongoose.connection.name);
    console.log("================================");

    // Start Express server
    app.listen(PORT, () => {
      console.log("================================");
      console.log(`HunarHub API running on port ${PORT}`);
      console.log("Cloudinary configuration detected");
      console.log("================================");
    });

  } catch (error) {
    console.error("Server Startup Failed:");
    console.error(error.message);
    process.exit(1);
  }
};

startServer();
