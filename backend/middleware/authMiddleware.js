
const jwt = require("jsonwebtoken");
const User = require("../models/User");

// ============================================
// AUTHENTICATION MIDDLEWARE
// ============================================

const protect = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    // Check Authorization header
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Not authorized. Please login.",
      });
    }

    const token = authHeader.split(" ")[1];

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Authentication token is missing.",
      });
    }

    // Verify JWT
    if (!process.env.JWT_SECRET) {
      console.error("JWT_SECRET is missing from environment variables.");

      return res.status(500).json({
        success: false,
        message: "Server authentication configuration error.",
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    if (!decoded.id) {
      return res.status(401).json({
        success: false,
        message: "Invalid authentication token.",
      });
    }

    // Find user in MongoDB
    const user = await User.findById(decoded.id).select("-password");

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "User account no longer exists.",
      });
    }

    // Attach authenticated user
    req.user = user;

    // Debug log
    console.log("Authenticated user:", {
      id: user._id,
      email: user.email,
      role: user.role,
    });

    next();
  } catch (error) {
    console.error("Authentication error:", error.message);

    if (error.name === "TokenExpiredError") {
      return res.status(401).json({
        success: false,
        message: "Your session has expired. Please login again.",
      });
    }

    if (error.name === "JsonWebTokenError") {
      return res.status(401).json({
        success: false,
        message: "Invalid authentication token. Please login again.",
      });
    }

    return res.status(401).json({
      success: false,
      message: "Authentication failed.",
    });
  }
};

// ============================================
// ROLE AUTHORIZATION MIDDLEWARE
// ============================================

const allowRoles = (...roles) => {
  const allowedRoles = roles.map((role) =>
    String(role).trim().toLowerCase()
  );

  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Please login to access this resource.",
      });
    }

    const userRole = String(req.user.role || "")
      .trim()
      .toLowerCase();

    if (!allowedRoles.includes(userRole)) {
      console.log("Role authorization failed:", {
        userRole,
        allowedRoles,
        userId: req.user._id,
      });

      return res.status(403).json({
        success: false,
        message: "You do not have permission to access this resource.",
        userRole,
        allowedRoles,
      });
    }

    next();
  };
};

module.exports = {
  protect,
  allowRoles,
};
