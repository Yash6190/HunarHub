
import React from "react";
import { Routes, Route, Outlet, useLocation } from "react-router-dom";

import { AuthProvider } from "./context/AuthContext";
import { CartProvider } from "./context/CartContext";

import Navbar from "./components/Navbar";
import Hero from "./components/Hero";
import Collections from "./components/Collections";
import Shop from "./components/Shop";
import ProtectedRoute from "./components/ProtectedRoute";
import AdminRoute from "./components/AdminRoute";

import Sell from "./components/Sell";
import About from "./components/About";
import ProductDetails from "./components/ProductDetails";

import ProductApprovals from "./admin/ProductApprovals";
import Sellers from "./admin/Seller";
import AllProducts from "./admin/AllProducts";
import AdminServiceOrders from "./admin/AdminServiceOrders";
import AdminServiceRequests from "./admin/AdminServiceRequests";
import MyOrders from "./components/MyOrders";
import ServiceManager from "./components/ServiceManager";
import ServiceDetails from "./components/ServiceDetails";
import MyServiceRequests from "./components/MyServiceRequests";
import MakerServiceRequests from "./components/MakerServiceRequests";
import AdminCategories from "./admin/AdminCategories";

//Using to ensure smoothness
import ScrollReveal from "./components/ScrollReveal";


import Journal, {
  JournalArticle,
  JournalPreview,
} from "./components/Journal";

import FeaturedProducts from "./components/FeaturedProducts";

import Login from "./components/auth/Login";
import Signup from "./components/auth/Signup";

import AdminLayout from "./admin/AdminLayout";
import AdminDashboard from "./admin/AdminDashboard";
import AdminOrders from "./admin/AdminOrders";
import ServiceApprovals from "./admin/ServiceApprovals";

import Cart from "./components/Cart";
import Checkout from "./components/Checkout";
import OrderTracking from "./components/OrderTracking";
import MakerOrders from "./components/MakerOrders";
import Services from "./components/Services";

import "./App.css";

function Home() {
  return (
    <>
      <ScrollReveal>
        <Hero />
      </ScrollReveal>

      <ScrollReveal delay={80}>
        <Collections />
      </ScrollReveal>

      <ScrollReveal delay={80}>
        <JournalPreview />
      </ScrollReveal>

      <ScrollReveal delay={80}>
        <FeaturedProducts />
      </ScrollReveal>

      <ScrollReveal delay={80}>
        <About />
      </ScrollReveal>
    </>
  );
}


function PageContent() {
  const location = useLocation();

  return (
    <div key={location.pathname} className="page-transition">
      <Outlet />
    </div>
  );
}

function Layout() {
  return (
    <main className="page-background">
      <div className="storefront container-fluid">
        <Navbar />

        <main className="page-content">
          <PageContent />
        </main>

        <footer className="footer">
          <p>HunarHub — Made with care, shared with the world.</p>
        </footer>
      </div>
    </main>
  );
}

function NotFound() {
  return <h1 className="page-title">404 - Page Not Found</h1>;
}

export default function App() {
  return (
    <AuthProvider>
      <CartProvider>
        <Routes>

          {/* PUBLIC WEBSITE */}
          <Route element={<Layout />}>
            <Route path="/" element={<Home />} />

            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<Signup />} />

            <Route path="/shop" element={<Shop />} />
            <Route path="/product/:id" element={<ProductDetails />} />

            <Route path="/services" element={<Services />} />
            <Route path="/services/:id" element={<ServiceDetails />} />

            <Route
              path="/my-service-requests"
              element={
                <ProtectedRoute allowedRoles={["customer"]} />
              }
            >
              <Route index element={<MyServiceRequests />} />
            </Route>

            <Route path="/about" element={<About />} />

            <Route path="/journal" element={<Journal />} />
            <Route
              path="/journal/:slug"
              element={<JournalArticle />}
            />

            <Route path="/cart" element={<Cart />} />

            <Route element={<ProtectedRoute allowedRoles={["customer"]} />}>
              <Route path="/my-orders" element={<MyOrders />} />
            </Route>

            {/* MAKER ROUTES */}
            <Route element={<ProtectedRoute allowedRoles={["maker"]} />}>
              <Route path="/sell" element={<Sell />} />
              <Route path="/maker/orders" element={<MakerOrders />} />
              <Route path="/maker/services" element={<ServiceManager />} />
              <Route
                path="/maker/service-requests"
                element={<MakerServiceRequests />}
              />
            </Route>

            {/* CUSTOMER AND ADMIN ROUTES */}
            <Route
              element={
                <ProtectedRoute allowedRoles={["customer", "admin"]} />
              }
            >
              <Route path="/checkout" element={<Checkout />} />
              <Route path="/orders/:id" element={<OrderTracking />} />
            </Route>

            <Route path="*" element={<NotFound />} />
          </Route>

          {/* ADMIN DASHBOARD */}
          <Route element={<AdminRoute />}>
            <Route path="/admin" element={<AdminLayout />}>
              <Route index element={<AdminDashboard />} />
              <Route path="orders" element={<AdminOrders />} />
              <Route path="sellers" element={<Sellers />} />
              <Route path="approvals" element={<ProductApprovals />} />
              <Route path="service-approvals" element={<ServiceApprovals />} />
              <Route path="service-orders" element={<AdminServiceOrders />} />
              <Route path="service-requests" element={<AdminServiceRequests />} />
              <Route path="categories" element={<AdminCategories />} />
              <Route path="products" element={<AllProducts />} />
            </Route>
          </Route>

        </Routes>
      </CartProvider>
    </AuthProvider>
  );
}
