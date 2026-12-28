
import React from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function ProtectedRoute({ allowedRoles = [], children }) {
  const { user, token, isLoggedIn } = useAuth();
  const location = useLocation();

  // Not logged in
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

  // Check permissions
  if (!allowedRoles.map((role) => role.toLowerCase()).includes(userRole)) {
    console.warn("Protected route access denied:", {
      userRole,
      allowedRoles,
      path: location.pathname,
    });

    return <Navigate to="/" replace />;
  }

  // Support both nested routes and children
  return children || <Outlet />;
}
