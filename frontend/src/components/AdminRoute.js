
import React from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function AdminRoute() {
  const { user, token, isLoggedIn } = useAuth();
  const location = useLocation();

  // Check authentication
  if (!isLoggedIn || !token || !user) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: location }}
      />
    );
  }

  // Normalize role
  const userRole = String(user.role || "").trim().toLowerCase();

  // Only admins can access admin routes
  if (userRole !== "admin") {
    return <Navigate to="/" replace />;
  }

  return <Outlet />;
}
