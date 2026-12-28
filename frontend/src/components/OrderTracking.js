
import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import "./css/OrderTracking.css";
import { API_URL, SERVER_URL } from "../config/api";

const statusSteps = [
  {
    key: "placed",
    label: "Order placed",
    description: "Your order has been received.",
  },
  {
    key: "confirmed",
    label: "Order confirmed",
    description: "The order has been confirmed.",
  },
  {
    key: "processing",
    label: "Preparing order",
    description: "Your maker is preparing your order.",
  },
  {
    key: "shipped",
    label: "Shipped",
    description: "Your order is on its way.",
  },
  {
    key: "out_for_delivery",
    label: "Out for delivery",
    description: "Your order is arriving soon.",
  },
  {
    key: "delivered",
    label: "Delivered",
    description: "Your order has been delivered.",
  },
];

function formatPrice(price) {
  return `₹${Number(price || 0).toLocaleString("en-IN")}`;
}

function formatDate(date) {
  if (!date) return "Date unavailable";

  return new Date(date).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getImageUrl(image) {
  if (!image) return "";

  if (image.startsWith("http://") || image.startsWith("https://")) {
    return image;
  }

  return `${SERVER_URL}${image.startsWith("/") ? "" : "/"}${image}`;
}

export default function OrderTracking() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { token } = useAuth();

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchOrder = async () => {
      if (!token) {
        setError("Please log in to view this order.");
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setError("");

        const response = await fetch(`${API_URL}/orders/my/${id}`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
          throw new Error(data.message || "Unable to load this order.");
        }

        setOrder(data.order || data);
      } catch (err) {
        setError(err.message || "Something went wrong.");
      } finally {
        setLoading(false);
      }
    };

    fetchOrder();
  }, [id, token]);

  if (loading) {
    return (
      <section className="order-tracking-page">
        <div className="tracking-message">Loading your order...</div>
      </section>
    );
  }

  if (error || !order) {
    return (
      <section className="order-tracking-page">
        <div className="tracking-message tracking-error">
          <h2>Unable to load order</h2>
          <p>{error || "Order not found."}</p>
          <button onClick={() => navigate("/shop")}>
            Back to shop
          </button>
        </div>
      </section>
    );
  }

  const currentStatus = order.orderStatus;
  const isCancelled = currentStatus === "cancelled";

  const currentStepIndex = statusSteps.findIndex(
    (step) => step.key === currentStatus
  );

  const trackingHistory = [...(order.tracking || [])].sort(
    (a, b) => new Date(b.date) - new Date(a.date)
  );

  const address = order.deliveryAddress || {};

  return (
    <section className="order-tracking-page">
      <div className="tracking-header">
        <span className="tracking-eyebrow">HUNARHUB ORDERS</span>
        <h1>
          Your order is <i>on its way.</i>
        </h1>
        <p>
          Follow your handmade purchase from order placement to delivery.
        </p>
      </div>

      <div className="tracking-order-card">
        <div className="tracking-order-top">
          <div>
            <span className="tracking-label">ORDER NUMBER</span>
            <h2>{order.orderNumber || order._id}</h2>
            <p>Placed on {formatDate(order.createdAt)}</p>
          </div>

          <span className={`tracking-status ${currentStatus}`}>
            {currentStatus?.replaceAll("_", " ")}
          </span>
        </div>

        <div className="tracking-progress">
          <h3>Delivery progress</h3>

          {isCancelled ? (
            <div className="tracking-cancelled">
              <strong>Order cancelled</strong>
              <p>This order is no longer being processed.</p>
            </div>
          ) : (
            <div className="tracking-timeline">
              {statusSteps.map((step, index) => {
                const completed = currentStepIndex >= index;
                const active = currentStepIndex === index;

                return (
                  <div
                    className={`tracking-step ${
                      completed ? "completed" : ""
                    } ${active ? "active" : ""}`}
                    key={step.key}
                  >
                    <div className="tracking-step-marker">
                      {completed ? "✓" : index + 1}
                    </div>

                    <div className="tracking-step-content">
                      <strong>{step.label}</strong>
                      <p>{step.description}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="tracking-history">
          <h3>Tracking updates</h3>

          {trackingHistory.length === 0 ? (
            <p>No tracking updates yet.</p>
          ) : (
            trackingHistory.map((event, index) => (
              <div
                className="tracking-history-item"
                key={event._id || index}
              >
                <span className="tracking-history-dot" />

                <div>
                  <strong>
                    {event.status?.replaceAll("_", " ")}
                  </strong>
                  <p>{event.message}</p>
                  <small>{formatDate(event.date)}</small>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="tracking-details-grid">
        <div className="tracking-detail-card">
          <h3>Delivery address</h3>
          <strong>{address.fullName}</strong>
          <p>{address.address}</p>
          {address.landmark && (
            <p>Landmark: {address.landmark}</p>
          )}
          <p>
            {address.city}, {address.state} - {address.pincode}
          </p>
          <p>Mobile: {address.mobile}</p>
        </div>

        <div className="tracking-detail-card">
          <h3>Payment summary</h3>

          <div className="tracking-price-row">
            <span>Subtotal</span>
            <strong>{formatPrice(order.subtotal)}</strong>
          </div>

          <div className="tracking-price-row">
            <span>Delivery</span>
            <strong>{formatPrice(order.deliveryCharge)}</strong>
          </div>

          <div className="tracking-price-row tracking-total">
            <span>Total</span>
            <strong>{formatPrice(order.totalAmount)}</strong>
          </div>

          <p>
            Payment method:{" "}
            <strong>{order.paymentMethod || "COD"}</strong>
          </p>

          <p>
            Payment status:{" "}
            <strong>{order.paymentStatus || "Pending"}</strong>
          </p>
        </div>
      </div>

      <div className="tracking-products-card">
        <h3>Items in your order</h3>

        {(order.items || []).map((item, index) => (
          <div
            className="tracking-product"
            key={item._id || index}
          >
            <div className="tracking-product-image">
              {item.image ? (
                <img
                  src={getImageUrl(item.image)}
                  alt={item.name}
                />
              ) : (
                <span>No image</span>
              )}
            </div>

            <div className="tracking-product-info">
              <strong>{item.name}</strong>
              <span>Quantity: {item.quantity}</span>
              <small>{formatPrice(item.price)} each</small>
            </div>

            <strong>
              {formatPrice(item.price * item.quantity)}
            </strong>
          </div>
        ))}
      </div>

      <button
        className="tracking-back-button"
        onClick={() => navigate("/shop")}
      >
        Continue shopping →
      </button>
    </section>
  );
}
