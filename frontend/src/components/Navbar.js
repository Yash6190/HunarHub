
import React, { useState } from "react";
import { NavLink, useNavigate, Link } from "react-router-dom";

import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);

  const { user, isLoggedIn, logout } = useAuth();
  const { cartCount } = useCart();

  const navigate = useNavigate();

  // Normalize user role before using it
  const role = String(user?.role || "").trim().toLowerCase();

  const isMaker = isLoggedIn && role === "maker";

  const closeMenu = () => {
    setMenuOpen(false);
  };

  const handleLogout = () => {
    logout();
    closeMenu();
    navigate("/");
  };

  return (
    <nav className="hh-navbar">

      {/* LOGO */}
      
      <NavLink to="/" className="logo" onClick={closeMenu}>
        <span className="logo-hunar">Hunar</span>
        <span className="logo-hub">Hub</span>
         <img
    src="/HunarHub.png"
    alt="HunarHub"
    className="logo-image"
  />
      </NavLink>

      {/* MOBILE MENU */}
      <button
        className="mobile-menu"
        type="button"
        aria-label="Toggle navigation"
        aria-expanded={menuOpen}
        onClick={() => setMenuOpen((previous) => !previous)}
      >
        <span>{menuOpen ? "✕" : "☰"}</span>
      </button>

      {/* NAVIGATION */}
      <div className={`nav-links ${menuOpen ? "show" : ""}`}>

        {/* SHOP - Hidden for makers */}
        {!isMaker && (
          
          <>
          <NavLink to="/shop" onClick={closeMenu}>
            Shop
          </NavLink>
          <NavLink to="/services" onClick={closeMenu}>
            Services
          </NavLink>
          </>
        )}

        {/* MAKER NAVIGATION */}
     {isMaker && (
  <>
    <NavLink to="/sell" onClick={closeMenu}>
      Sell
    </NavLink>

    <NavLink to="/maker/services" onClick={closeMenu}>
      My Services
    </NavLink>

    <Link to="/maker/service-requests">
  Service Requests
</Link>

    <NavLink to="/maker/orders" onClick={closeMenu}>
      My Orders
    </NavLink>
  </>
)}


        <NavLink to="/about" onClick={closeMenu}>
          About
        </NavLink>

        <NavLink to="/journal" onClick={closeMenu}>
          Journal
        </NavLink>
        {/* MAKER NAVIGATION */}

        {/* CART - Hidden for makers */}
        {!isMaker && (
          <Link
            to="/cart"
            className="navbar-cart"
            onClick={closeMenu}
            aria-label={`Shopping cart, ${cartCount} items`}
          >
            <span className="cart-icon">🛒</span>

            {cartCount > 0 && (
              <span className="cart-count">
                {cartCount > 99 ? "99+" : cartCount}
              </span>
            )}
          </Link>
        )}
        {isLoggedIn && role === "customer" && (
  <NavLink to="/my-orders" onClick={closeMenu}>
    My Orders
  </NavLink>
)}
        {/* AUTHENTICATION */}
        {isLoggedIn ? (
          <div className="user-menu">

            <span className="user-greeting">
              Hi, {user?.name || "User"}
            </span>

            <button
              type="button"
              className="logout-button"
              onClick={handleLogout}
            >
              Logout
            </button>

          </div>
        ) : (
          <div className="auth-links">

            <Link
              to="/login"
              className="login-link"
              onClick={closeMenu}
            >
              Login
            </Link>

            <Link
              to="/signup"
              className="signup-link"
              onClick={closeMenu}
            >
              Sign Up
            </Link>

          </div>
        )}

      </div>
    </nav>
  );
}
