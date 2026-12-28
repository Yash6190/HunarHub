
import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useCart } from "../context/CartContext";
import { useAuth } from "../context/AuthContext";
import { API_URL, SERVER_URL } from "../config/api";
import "./css/Checkout.css";

const initialAddress = {
  fullName: "",
  mobile: "",
  email: "",
  address: "",
  landmark: "",
  city: "",
  state: "",
  pincode: "",
};

function formatPrice(price) {
  return `₹${Number(price || 0).toLocaleString("en-IN")}`;
}

function getImageUrl(image) {
  if (!image) return "";

  if (image.startsWith("http://") || image.startsWith("https://")) {
    return image;
  }

  return `${SERVER_URL}${image.startsWith("/") ? "" : "/"}${image}`;
}

// Load Razorpay Checkout script when needed.
function loadRazorpayScript() {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }

    const existingScript = document.querySelector(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
    );

    if (existingScript) {
      existingScript.addEventListener("load", () => resolve(true), {
        once: true,
      });
      existingScript.addEventListener("error", () => resolve(false), {
        once: true,
      });
      return;
    }

    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;

    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);

    document.body.appendChild(script);
  });
}

export default function Checkout() {
  const navigate = useNavigate();
  const { user, token } = useAuth();

  const {
    cartItems,
    cartCount,
    cartSubtotal,
    clearCart,
  } = useCart();

  const [address, setAddress] = useState({
    ...initialAddress,
    fullName: user?.name || "",
    email: user?.email || "",
  });

  const [paymentMethod, setPaymentMethod] = useState("COD");
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const deliveryCharge = 0;
  const grandTotal = cartSubtotal + deliveryCharge;

  useEffect(() => {
    setAddress((previous) => ({
      ...previous,
      fullName: previous.fullName || user?.name || "",
      email: previous.email || user?.email || "",
    }));
  }, [user]);

  const handleChange = (e) => {
    const { name, value } = e.target;

    setAddress((previous) => ({
      ...previous,
      [name]: value,
    }));

    setErrors((previous) => ({
      ...previous,
      [name]: "",
    }));

    setServerError("");
  };

  const validateForm = () => {
    const newErrors = {};

    if (!address.fullName.trim()) {
      newErrors.fullName = "Please enter your full name.";
    }

    if (!/^[6-9]\d{9}$/.test(address.mobile)) {
      newErrors.mobile = "Enter a valid 10-digit Indian mobile number.";
    }

    if (!/^\S+@\S+\.\S+$/.test(address.email)) {
      newErrors.email = "Enter a valid email address.";
    }

    if (!address.address.trim()) {
      newErrors.address = "Please enter your delivery address.";
    }

    if (!address.city.trim()) {
      newErrors.city = "Please enter your city.";
    }

    if (!address.state.trim()) {
      newErrors.state = "Please enter your state.";
    }

    if (!/^\d{6}$/.test(address.pincode)) {
      newErrors.pincode = "Enter a valid 6-digit PIN code.";
    }

    setErrors(newErrors);

    return Object.keys(newErrors).length === 0;
  };

  const getCheckoutPayload = () => ({
    items: cartItems.map((item) => ({
      productId: item.productId,
      quantity: Number(item.quantity),
    })),

    deliveryAddress: {
      ...address,
      fullName: address.fullName.trim(),
      mobile: address.mobile.trim(),
      email: address.email.trim(),
      address: address.address.trim(),
      landmark: address.landmark.trim(),
      city: address.city.trim(),
      state: address.state.trim(),
      pincode: address.pincode.trim(),
    },
  });

  // ============================================
  // CASH ON DELIVERY
  // ============================================

  const placeCODOrder = async () => {
    const response = await fetch(`${API_URL}/orders`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        ...getCheckoutPayload(),
        paymentMethod: "COD",
      }),
    });

    const data = await response.json().catch(() => ({}));

    console.log("COD ORDER RESPONSE:", data);

    if (!response.ok) {
      throw new Error(
        data.message || `Order failed (HTTP ${response.status}).`
      );
    }

    const createdOrder = data.order || data;
    const orderId = createdOrder?._id;

    if (!orderId) {
      throw new Error("The server did not return an order ID.");
    }

    clearCart();

    navigate(`/orders/${orderId}`, {
      state: { order: createdOrder },
    });
  };

  // ============================================
  // RAZORPAY ONLINE PAYMENT
  // ============================================

  const startOnlinePayment = async () => {
    const scriptLoaded = await loadRazorpayScript();

    if (!scriptLoaded || !window.Razorpay) {
      throw new Error(
        "Unable to load Razorpay Checkout. Please check your internet connection."
      );
    }

    // Step 1: Create an order on your backend.
    const response = await fetch(`${API_URL}/payments/create-order`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(getCheckoutPayload()),
    });

    const data = await response.json().catch(() => ({}));

    console.log("RAZORPAY ORDER RESPONSE:", data);

    if (!response.ok) {
      throw new Error(data.message || "Unable to create payment order.");
    }

    if (
      !data.razorpayOrderId ||
      !data.key ||
      !data.orderId
    ) {
      throw new Error("Invalid Razorpay order response from server.");
    }

    // Step 2: Open Razorpay Checkout.
    const options = {
      key: data.key,
      amount: data.amount,
      currency: data.currency,
      name: "HunarHub",
      description: `Payment for order ${data.orderNumber}`,
      order_id: data.razorpayOrderId,

      prefill: {
        name: data.customer?.name || address.fullName,
        email: data.customer?.email || address.email,
        contact: data.customer?.contact || address.mobile,
      },

      notes: {
        hunarhubOrderId: data.orderId,
        orderNumber: data.orderNumber,
      },

      theme: {
        color: "#a64b32",
      },

      handler: async (paymentResponse) => {
        try {
          setServerError("Verifying your payment...");

          // Step 3: Verify payment on your backend.
          const verifyResponse = await fetch(`${API_URL}/payments/verify`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify(paymentResponse),
          });

          const verifyData = await verifyResponse.json().catch(() => ({}));

          console.log("PAYMENT VERIFICATION:", verifyData);

          if (!verifyResponse.ok || !verifyData.success) {
            throw new Error(
              verifyData.message || "Payment verification failed."
            );
          }

          // Step 4: Fetch the saved order for the order details page.
          const orderResponse = await fetch(
            `${API_URL}/orders/my/${data.orderId}`,
            {
              headers: {
                Authorization: `Bearer ${token}`,
              },
            }
          );

          const orderData = await orderResponse.json().catch(() => ({}));

          if (!orderResponse.ok || !orderData.order) {
            throw new Error(
              "Payment was verified, but the order details could not be loaded. Check My Orders."
            );
          }

          clearCart();

          navigate(`/orders/${data.orderId}`, {
            state: { order: orderData.order },
          });
        } catch (error) {
          console.error("Payment verification error:", error);
          setServerError(error.message || "Unable to verify payment.");
          setIsSubmitting(false);
        }
      },

      modal: {
        ondismiss: () => {
          setServerError(
            "Payment window closed. Your order has not been confirmed as paid. You can try again."
          );
          setIsSubmitting(false);
        },
      },
    };

    const razorpay = new window.Razorpay(options);

    razorpay.on("payment.failed", (response) => {
      console.error("RAZORPAY PAYMENT FAILED:", response.error);

      setServerError(
        response.error?.description ||
          "Payment failed. Please try again or choose Cash on Delivery."
      );

      setIsSubmitting(false);
    });

    razorpay.open();
  };

  // ============================================
  // FORM SUBMISSION
  // ============================================

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (isSubmitting) return;

    if (cartItems.length === 0) {
      navigate("/shop");
      return;
    }

    if (!user || !token) {
      setServerError("Please log in before placing your order.");
      return;
    }

    if (!validateForm()) return;

    try {
      setIsSubmitting(true);
      setServerError("");

      if (paymentMethod === "COD") {
        await placeCODOrder();
      } else if (paymentMethod === "ONLINE") {
        await startOnlinePayment();
      }
    } catch (error) {
      console.error("Checkout error:", error);
      setServerError(error.message || "Unable to place your order.");
      setIsSubmitting(false);
    }
  };

  if (cartItems.length === 0) {
    return (
      <section className="checkout-page">
        <div className="checkout-empty">
          <h2>Your cart is empty.</h2>
          <p>Add some handmade products before checking out.</p>
          <button onClick={() => navigate("/shop")}>
            Explore the shop →
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="checkout-page">
      <div className="checkout-heading">
        <span className="checkout-eyebrow">ALMOST YOURS</span>
        <h1>
          Complete your <i>order.</i>
        </h1>
        <p>Enter your delivery details and review your order.</p>
      </div>

      <div className="checkout-layout">
        <div className="checkout-main">
          <form onSubmit={handleSubmit}>
            {serverError && (
              <div className="checkout-error" role="alert">
                {serverError}
              </div>
            )}

            {/* DELIVERY INFORMATION */}
            <div className="checkout-card">
              <div className="checkout-card-heading">
                <span className="checkout-step">01</span>
                <div>
                  <h2>Delivery information</h2>
                  <p>Where should we deliver your order?</p>
                </div>
              </div>

              <div className="checkout-form-grid">
                <div className="checkout-field full-width">
                  <label>Full name *</label>
                  <input
                    type="text"
                    name="fullName"
                    placeholder="Enter your full name"
                    value={address.fullName}
                    onChange={handleChange}
                  />
                  {errors.fullName && (
                    <small className="checkout-error">
                      {errors.fullName}
                    </small>
                  )}
                </div>

                <div className="checkout-field">
                  <label>Mobile number *</label>
                  <input
                    type="tel"
                    name="mobile"
                    maxLength="10"
                    placeholder="10-digit mobile number"
                    value={address.mobile}
                    onChange={(e) =>
                      handleChange({
                        target: {
                          name: "mobile",
                          value: e.target.value.replace(/\D/g, ""),
                        },
                      })
                    }
                  />
                  {errors.mobile && (
                    <small className="checkout-error">
                      {errors.mobile}
                    </small>
                  )}
                </div>

                <div className="checkout-field">
                  <label>Email address *</label>
                  <input
                    type="email"
                    name="email"
                    placeholder="you@example.com"
                    value={address.email}
                    onChange={handleChange}
                  />
                  {errors.email && (
                    <small className="checkout-error">
                      {errors.email}
                    </small>
                  )}
                </div>

                <div className="checkout-field full-width">
                  <label>House number and street address *</label>
                  <input
                    type="text"
                    name="address"
                    placeholder="House number, street, area"
                    value={address.address}
                    onChange={handleChange}
                  />
                  {errors.address && (
                    <small className="checkout-error">
                      {errors.address}
                    </small>
                  )}
                </div>

                <div className="checkout-field full-width">
                  <label>Landmark (optional)</label>
                  <input
                    type="text"
                    name="landmark"
                    placeholder="Nearby landmark"
                    value={address.landmark}
                    onChange={handleChange}
                  />
                </div>

                <div className="checkout-field">
                  <label>City *</label>
                  <input
                    type="text"
                    name="city"
                    placeholder="Your city"
                    value={address.city}
                    onChange={handleChange}
                  />
                  {errors.city && (
                    <small className="checkout-error">
                      {errors.city}
                    </small>
                  )}
                </div>

                <div className="checkout-field">
                  <label>State *</label>
                  <input
                    type="text"
                    name="state"
                    placeholder="Your state"
                    value={address.state}
                    onChange={handleChange}
                  />
                  {errors.state && (
                    <small className="checkout-error">
                      {errors.state}
                    </small>
                  )}
                </div>

                <div className="checkout-field">
                  <label>PIN code *</label>
                  <input
                    type="text"
                    name="pincode"
                    maxLength="6"
                    placeholder="6-digit PIN code"
                    value={address.pincode}
                    onChange={(e) =>
                      handleChange({
                        target: {
                          name: "pincode",
                          value: e.target.value.replace(/\D/g, ""),
                        },
                      })
                    }
                  />
                  {errors.pincode && (
                    <small className="checkout-error">
                      {errors.pincode}
                    </small>
                  )}
                </div>
              </div>
            </div>

            {/* DELIVERY METHOD */}
            <div className="checkout-card">
              <div className="checkout-card-heading">
                <span className="checkout-step">02</span>
                <div>
                  <h2>Delivery method</h2>
                  <p>Simple and convenient delivery.</p>
                </div>
              </div>

              <label className="delivery-option">
                <input type="radio" name="delivery" checked readOnly />
                <div className="delivery-option-content">
                  <strong>Standard delivery</strong>
                  <span>
                    Your order will be delivered to your address.
                  </span>
                </div>
                <strong className="delivery-option-price">Free</strong>
              </label>
            </div>

            {/* PAYMENT METHOD */}
            <div className="checkout-card checkout-payment-preview">
              <div className="checkout-card-heading">
                <span className="checkout-step">03</span>
                <div>
                  <h2>Payment</h2>
                  <p>Choose how you would like to pay.</p>
                </div>
              </div>

              <label className="delivery-option">
                <input
                  type="radio"
                  name="payment"
                  value="ONLINE"
                  checked={paymentMethod === "ONLINE"}
                  onChange={() => {
                    setPaymentMethod("ONLINE");
                    setServerError("");
                  }}
                />

                <div className="delivery-option-content">
                  <strong>UPI / Online Payment</strong>
                  <span>
                    Pay securely using Razorpay. Supports available payment
                    methods in Checkout.
                  </span>
                </div>

                <strong className="delivery-option-price">Online</strong>
              </label>

              <label className="delivery-option">
                <input
                  type="radio"
                  name="payment"
                  value="COD"
                  checked={paymentMethod === "COD"}
                  onChange={() => {
                    setPaymentMethod("COD");
                    setServerError("");
                  }}
                />

                <div className="delivery-option-content">
                  <strong>Cash on Delivery</strong>
                  <span>
                    Pay when your handmade products arrive.
                  </span>
                </div>

                <strong className="delivery-option-price">COD</strong>
              </label>

              <div className="checkout-payment-note">
                <span>♡</span>
                <p>
                  {paymentMethod === "COD"
                    ? "You can pay directly when your order is delivered."
                    : "You will be redirected to Razorpay's secure payment window to complete your payment."}
                </p>
              </div>
            </div>

            <button
              type="submit"
              className="checkout-place-order"
              disabled={isSubmitting}
            >
              {isSubmitting
                ? paymentMethod === "ONLINE"
                  ? "Opening secure payment..."
                  : "Placing your order..."
                : paymentMethod === "ONLINE"
                  ? "Pay securely"
                  : "Place order"}

              {!isSubmitting && <span> →</span>}
            </button>
          </form>
        </div>

        {/* ORDER SUMMARY */}
        <aside className="checkout-summary">
          <h2>Your order</h2>

          <p className="checkout-summary-subtitle">
            {cartCount} {cartCount === 1 ? "item" : "items"} in your bag
          </p>

          <div className="checkout-summary-items">
            {cartItems.map((item) => (
              <div className="checkout-summary-item" key={item.productId}>
                <div className="checkout-summary-image">
                  {item.image ? (
                    <img src={getImageUrl(item.image)} alt={item.name} />
                  ) : (
                    <span>No image</span>
                  )}
                </div>

                <div className="checkout-summary-product">
                  <strong>{item.name}</strong>
                  <span>Qty: {item.quantity}</span>
                  <small>{formatPrice(item.price)} each</small>
                </div>

                <strong className="checkout-summary-item-total">
                  {formatPrice(item.price * item.quantity)}
                </strong>
              </div>
            ))}
          </div>

          <div className="checkout-summary-divider" />

          <div className="checkout-summary-row">
            <span>Subtotal</span>
            <strong>{formatPrice(cartSubtotal)}</strong>
          </div>

          <div className="checkout-summary-row">
            <span>Delivery</span>
            <strong>Free</strong>
          </div>

          <div className="checkout-summary-divider" />

          <div className="checkout-summary-total">
            <span>Total amount</span>
            <strong>{formatPrice(grandTotal)}</strong>
          </div>

          <p className="checkout-summary-note">
            {paymentMethod === "COD"
              ? "You will pay the total amount through Cash on Delivery."
              : "You will pay the total amount securely through Razorpay."}
          </p>

          <button
            type="button"
            className="checkout-back-cart"
            onClick={() => navigate("/cart")}
            disabled={isSubmitting}
          >
            ← Return to cart
          </button>
        </aside>
      </div>
    </section>
  );
}
