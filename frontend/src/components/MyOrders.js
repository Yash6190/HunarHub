
import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import ReviewSection from "../components/ReviewSection";
import { API_URL, SERVER_URL } from "../config/api";
import "../components/css/MyOrders.css";

const STEPS = ["Placed", "Processing", "Shipped", "Delivered"];

const STEP_OF = {
  placed: 0,
  pending: 0,
  confirmed: 0,
  accepted: 1,
  processing: 1,
  shipped: 2,
  out_for_delivery: 2,
  delivered: 3,
  completed: 3,
};

const NOTES = {
  pending: "Waiting for the maker to respond.",
  accepted: "The maker accepted your request.",
  rejected: "The maker declined this request.",
  completed: "This service is complete.",
};

const DELIVERY_STEPS = [
  "Payment confirmed",
  "Service in progress",
  "Service completed",
  "Dispatched",
  "In transit",
  "Delivered",
];

const imageUrl = (image) => {
  if (!image) return "";

  return image.startsWith("http")
    ? image
    : `${SERVER_URL}${image.startsWith("/") ? "" : "/"}${image}`;
};

const price = (value) =>
  `₹${Number(value || 0).toLocaleString("en-IN")}`;

const date = (value) =>
  value
    ? new Date(value).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "—";

const statusClass = (status) =>
  String(status || "pending").toLowerCase().replace(/\s+/g, "-");

const sortByNewest = (items) =>
  [...items].sort(
    (a, b) =>
      new Date(b.createdAt || 0).getTime() -
      new Date(a.createdAt || 0).getTime()
  );

const Status = ({ value }) => (
  <span className={`mo-status ${statusClass(value)}`}>
    {String(value || "Pending").replace(/_/g, " ")}
  </span>
);

const Thumb = ({ src, name }) =>
  src ? (
    <img className="mo-thumb" src={imageUrl(src)} alt={name} />
  ) : (
    <div className="mo-thumb mo-thumb-empty" aria-hidden="true">
      {(name || "H").charAt(0).toUpperCase()}
    </div>
  );

const Empty = ({ text, action, onClick }) => (
  <div className="mo-empty">
    <div className="mo-empty-icon">⌑</div>
    <p>{text}</p>

    {action && (
      <button className="mo-button primary" onClick={onClick}>
        {action}
      </button>
    )}
  </div>
);

const FILTER_OPTIONS = {
  orders: [
    ["all", "All orders"],
    ["pending", "Pending"],
    ["placed", "Placed"],
    ["confirmed", "Confirmed"],
    ["processing", "Processing"],
    ["shipped", "Shipped"],
    ["out_for_delivery", "Out for delivery"],
    ["delivered", "Delivered"],
    ["cancelled", "Cancelled"],
    ["paid", "Paid"],
    ["unpaid", "Unpaid"],
    ["failed", "Payment failed"],
    ["refunded", "Refunded"],
  ],

  services: [
    ["all", "All services"],
    ["pending", "Pending"],
    ["accepted", "Accepted"],
    ["rejected", "Rejected"],
    ["paid", "Paid"],
    ["unpaid", "Unpaid"],
    ["failed", "Payment failed"],
    ["refunded", "Refunded"],
    ["awaiting_payment", "Awaiting payment"],
    ["ready_to_start", "Ready to start"],
    ["in_progress", "In progress"],
    ["completed", "Completed"],
  ],
};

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

// Determines the state of each service tracking stage.
const getDeliveryTrackingState = (order, index) => {
  const paid = order.paymentStatus === "paid";
  const serviceStatus = order.serviceStatus;
  const deliveryStatus = order.deliveryStatus || "not_started";

  const serviceStarted =
    serviceStatus === "in_progress" ||
    serviceStatus === "completed";

  const serviceCompleted = serviceStatus === "completed";

  const dispatched = [
    "dispatched",
    "in_transit",
    "delivered",
  ].includes(deliveryStatus);

  const inTransit = [
    "in_transit",
    "delivered",
  ].includes(deliveryStatus);

  const delivered = deliveryStatus === "delivered";

  const completed = [
    paid,
    serviceStarted,
    serviceCompleted,
    dispatched,
    inTransit,
    delivered,
  ];

  if (completed[index]) return "done";

  // Identify the next stage that is waiting for an update.
  if (index === 0) {
    return order.paymentStatus === "failed" ? "failed" : "current";
  }

  if (index === 1) {
    if (!paid) return "upcoming";
    return "current";
  }

  if (index === 2) {
    if (!serviceStarted) return "upcoming";
    return "current";
  }

  if (index === 3) {
    if (!serviceCompleted) return "upcoming";
    return "current";
  }

  if (index === 4) {
    if (!dispatched) return "upcoming";
    return "current";
  }

  if (index === 5) {
    if (!inTransit) return "upcoming";
    return "current";
  }

  return "upcoming";
};

const getDeliveryTrackingDetail = (order, index) => {
  const deliveryStatus = order.deliveryStatus || "not_started";

  const details = [
    order.paymentStatus === "paid"
      ? `Payment confirmed${order.paidAt ? ` on ${date(order.paidAt)}` : ""}`
      : order.paymentStatus === "failed"
      ? "Payment failed. Please try again."
      : "Waiting for payment confirmation.",

    order.serviceStatus === "in_progress" ||
    order.serviceStatus === "completed"
      ? "The maker has started working on your service."
      : order.paymentStatus === "paid"
      ? "Waiting for the maker to start your service."
      : "Your service will start after payment confirmation.",

    order.serviceStatus === "completed"
      ? "The maker has completed your service."
      : "Waiting for the maker to complete your service.",

    ["dispatched", "in_transit", "delivered"].includes(deliveryStatus)
      ? `Your order was dispatched${order.deliveryUpdatedAt ? ` (last updated ${date(order.deliveryUpdatedAt)})` : ""}.`
      : order.serviceStatus === "completed"
      ? "Waiting for the admin to mark your order as dispatched."
      : "Dispatch will begin after service completion.",

    ["in_transit", "delivered"].includes(deliveryStatus)
      ? "Your order is on its way."
      : deliveryStatus === "dispatched"
      ? "Your order has been dispatched. Waiting for transit update."
      : "Waiting for dispatch.",

    deliveryStatus === "delivered"
      ? "Your order has been marked as delivered."
      : deliveryStatus === "in_transit"
      ? "Your order is in transit. Waiting for delivery confirmation."
      : "Waiting for delivery confirmation.",
  ];

  return details[index];
};

export default function MyOrders() {
  const { token } = useAuth();
  const navigate = useNavigate();

  const [orders, setOrders] = useState([]);
  const [requests, setRequests] = useState([]);
  const [serviceOrders, setServiceOrders] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [paymentMessage, setPaymentMessage] = useState("");
  const [reviewOrder, setReviewOrder] = useState(null);

  const [tab, setTab] = useState("orders");
  const [filter, setFilter] = useState("all");
  const [attempt, setAttempt] = useState(0);
  const [processingPaymentId, setProcessingPaymentId] = useState(null);

  const [expandedServiceId, setExpandedServiceId] = useState(null);

  useEffect(() => {
    const loadActivity = async () => {
      if (!token) {
        setLoading(false);
        return;
      }

      setLoading(true);
      setError("");

      const load = async (path, key) => {
        const response = await fetch(`${API_URL}/${path}`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        if (!response.ok) throw new Error(path);

        const data = await response.json();

        return Array.isArray(data) ? data : data[key] || [];
      };

      const [o, r, so] = await Promise.allSettled([
        load("orders/my", "orders"),
        load("service-requests/my", "requests"),
        load("service-orders/my", "orders"),
      ]);

      if (o.status === "fulfilled") setOrders(o.value);
      if (r.status === "fulfilled") setRequests(r.value);
      if (so.status === "fulfilled") setServiceOrders(so.value);

      const failed = [
        o.status === "rejected" && "product orders",
        r.status === "rejected" && "service requests",
        so.status === "rejected" && "service orders",
      ].filter(Boolean);

      if (failed.length) {
        setError(`We couldn't load your ${failed.join(", ")}.`);
      }

      setLoading(false);
    };

    loadActivity();
  }, [token, attempt]);

  useEffect(() => {
    setFilter("all");
  }, [tab]);

  const handleServicePayment = async (serviceOrder) => {
    if (processingPaymentId) return;

    try {
      setProcessingPaymentId(serviceOrder._id);
      setPaymentMessage("");
      setError("");

      const scriptLoaded = await loadRazorpayScript();

      if (!scriptLoaded || !window.Razorpay) {
        throw new Error(
          "Unable to load Razorpay Checkout. Check your internet connection."
        );
      }

      const response = await fetch(
        `${API_URL}/service-orders/${serviceOrder._id}/pay`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to initiate payment.");
      }

      if (!data.razorpayOrderId || !data.key || !data.orderId) {
        throw new Error("Invalid payment response from the server.");
      }

      const options = {
        key: data.key,
        amount: data.amount,
        currency: data.currency,
        name: "HunarHub",
        description: `Service order ${data.orderNumber}`,
        order_id: data.razorpayOrderId,

        prefill: {
          name: data.customer?.name || "",
          email: data.customer?.email || "",
        },

        notes: {
          hunarhubServiceOrderId: data.orderId,
          orderNumber: data.orderNumber,
        },

        theme: {
          color: "#a34a32",
        },

        handler: async (paymentResponse) => {
          try {
            setPaymentMessage("Verifying your payment...");

            const verifyResponse = await fetch(
              `${API_URL}/service-orders/verify`,
              {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                  Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify(paymentResponse),
              }
            );

            const verifyData = await verifyResponse.json();

            if (!verifyResponse.ok || !verifyData.success) {
              throw new Error(
                verifyData.message || "Payment verification failed."
              );
            }

            setPaymentMessage("Payment successful!");
            setAttempt((previous) => previous + 1);
          } catch (err) {
            console.error("Service payment verification error:", err);
            setError(err.message || "Unable to verify payment.");
          } finally {
            setProcessingPaymentId(null);
          }
        },

        modal: {
          ondismiss: () => {
            setPaymentMessage(
              "Payment window closed. Your service order is still pending payment."
            );

            setProcessingPaymentId(null);
          },
        },
      };

      const razorpay = new window.Razorpay(options);

      razorpay.on("payment.failed", (response) => {
        console.error("Service payment failed:", response.error);

        setError(
          response.error?.description || "Payment failed. Please try again."
        );

        setProcessingPaymentId(null);
      });

      razorpay.open();
    } catch (err) {
      console.error("Service payment error:", err);
      setError(err.message || "Unable to process payment.");
      setProcessingPaymentId(null);
    }
  };

  const getServiceRequestId = (order) =>
    String(order.serviceRequest?._id || order.serviceRequest || "");

  const serviceOrderRequestIds = new Set(
    serviceOrders.map(getServiceRequestId).filter(Boolean)
  );

  const visibleRequests = requests.filter(
    (request) =>
      request.status === "rejected" ||
      !serviceOrderRequestIds.has(String(request._id))
  );

  const filteredOrders = useMemo(() => {
    const sorted = sortByNewest(orders);

    if (filter === "all") return sorted;

    return sorted.filter((order) => {
      const orderStatus = statusClass(order.orderStatus || order.status);
      const paymentStatus = statusClass(order.paymentStatus);

      if (filter === "paid") return paymentStatus === "paid";

      if (filter === "unpaid") {
        return !order.paymentStatus || paymentStatus === "pending";
      }

      if (filter === "failed" || filter === "refunded") {
        return paymentStatus === filter;
      }

      return orderStatus === filter;
    });
  }, [orders, filter]);

  const filteredRequests = useMemo(() => {
    const sorted = sortByNewest(visibleRequests);

    if (filter === "all") return sorted;

    return sorted.filter(
      (request) => statusClass(request.status) === filter
    );
  }, [visibleRequests, filter]);

  const filteredServiceOrders = useMemo(() => {
    const sorted = sortByNewest(serviceOrders);

    if (filter === "all") return sorted;

    return sorted.filter((order) => {
      const paymentStatus = statusClass(order.paymentStatus);
      const serviceStatus = statusClass(order.serviceStatus);

      if (filter === "paid") return paymentStatus === "paid";

      if (filter === "unpaid") {
        return paymentStatus === "pending" || !order.paymentStatus;
      }

      if (filter === "failed" || filter === "refunded") {
        return paymentStatus === filter;
      }

      return serviceStatus === filter;
    });
  }, [serviceOrders, filter]);

  const filteredServiceActivity = useMemo(() => {
    const combined = [
      ...filteredRequests.map((request) => ({
        type: "request",
        data: request,
      })),

      ...filteredServiceOrders.map((order) => ({
        type: "serviceOrder",
        data: order,
      })),
    ];

    return combined.sort(
      (a, b) =>
        new Date(b.data.createdAt || 0).getTime() -
        new Date(a.data.createdAt || 0).getTime()
    );
  }, [filteredRequests, filteredServiceOrders]);

  const tabs = [
    ["orders", "Products", orders.length],
    [
      "services",
      "Services",
      visibleRequests.length + serviceOrders.length,
    ],
  ];

  if (loading) {
    return (
      <main
        className="mo-page"
        aria-busy="true"
        aria-label="Loading your orders"
      >
        <div className="mo-skeleton" />
        <div className="mo-skeleton" />
        <div className="mo-skeleton" />
      </main>
    );
  }

  return (
    <main className="mo-page">
      <header className="mo-header">
        <div>
          <span className="mo-eyebrow">YOUR HUNARHUB ACTIVITY</span>
          <h1>My orders</h1>
          <p>Keep track of your purchases and service requests.</p>
        </div>
      </header>

      {error && (
        <div className="mo-alert" role="alert">
          <span>{error}</span>

          <button
            className="mo-button"
            onClick={() => setAttempt((previous) => previous + 1)}
          >
            Try again
          </button>
        </div>
      )}

      {paymentMessage && (
        <div className="mo-alert success" role="status">
          {paymentMessage}
        </div>
      )}

      <nav className="mo-tabs" aria-label="Order type">
        {tabs.map(([id, label, count]) => (
          <button
            key={id}
            className={tab === id ? "active" : ""}
            aria-pressed={tab === id}
            onClick={() => setTab(id)}
          >
            {label}
            <span>{count}</span>
          </button>
        ))}
      </nav>

      <div className="mo-toolbar">
        <div>
          <h2>
            {tab === "orders" ? "Product orders" : "Service activity"}
          </h2>

          <p>
            {tab === "orders"
              ? "View your purchase and delivery status."
              : "View your requests, payments and service progress."}
          </p>
        </div>

        <label className="mo-filter">
          <span>Filter by</span>

          <select
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
          >
            {FILTER_OPTIONS[tab].map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* PRODUCT ORDERS */}
      {tab === "orders" &&
        (filteredOrders.length === 0 ? (
          <Empty
            text={
              orders.length === 0
                ? "You haven't placed any product orders yet."
                : "No product orders match this filter."
            }
            action={orders.length === 0 ? "Browse products" : null}
            onClick={() => navigate("/shop")}
          />
        ) : (
          <div className="mo-list">
            {filteredOrders.map((order) => {
              const items = order.orderItems || order.items || [];
              const status = statusClass(
                order.orderStatus || order.status
              );

              const step = STEP_OF[status];
              const delivered = step === 3;
              const open = reviewOrder === order._id;

              return (
                <article className="mo-card" key={order._id}>
                  <div className="mo-card-head">
                    <div>
                      <span className="mo-card-label">
                        PRODUCT ORDER
                      </span>

                      <h3>
                        Order #
                        {order.orderNumber ||
                          order._id?.slice(-8).toUpperCase()}
                      </h3>

                      <p>Placed on {date(order.createdAt)}</p>
                    </div>

                    <Status value={status} />
                  </div>

                  {step !== undefined && (
                    <ol className="mo-steps">
                      {STEPS.map((label, i) => (
                        <li
                          key={label}
                          className={i <= step ? "done" : ""}
                          aria-current={i === step ? "step" : undefined}
                        >
                          {label}
                        </li>
                      ))}
                    </ol>
                  )}

                  {items.map((item, index) => {
                    const product = item.product || item;

                    return (
                      <div
                        className="mo-product"
                        key={item._id || product._id || index}
                      >
                        <Thumb
                          src={product.image}
                          name={product.name || "Product"}
                        />

                        <div className="mo-grow">
                          <strong>{product.name || "Product"}</strong>
                          <p>Quantity: {item.quantity || 1}</p>
                        </div>

                        <strong className="mo-item-price">
                          {price(item.price || product.price)}
                        </strong>
                      </div>
                    );
                  })}

                  <div className="mo-card-foot">
                    <div className="mo-total">
                      <span>Total amount</span>
                      <strong>
                        {price(order.totalPrice || order.totalAmount)}
                      </strong>
                    </div>

                    {delivered ? (
                      <button
                        className="mo-button"
                        aria-expanded={open}
                        onClick={() =>
                          setReviewOrder(open ? null : order._id)
                        }
                      >
                        {open ? "Close review" : "Write a review"}
                      </button>
                    ) : (
                      !["cancelled", "rejected"].includes(status) && (
                        <button
                          className="mo-button primary"
                          onClick={() => navigate(`/orders/${order._id}`)}
                        >
                          Track order
                        </button>
                      )
                    )}
                  </div>

                  {open &&
                    items.map((item, index) => {
                      const product = item.product || item;

                      return (
                        <ReviewSection
                          key={product._id || index}
                          productId={product._id}
                          token={token}
                        />
                      );
                    })}
                </article>
              );
            })}
          </div>
        ))}

      {/* SERVICE ACTIVITY */}
      {tab === "services" &&
        (filteredServiceActivity.length === 0 ? (
          <Empty
            text={
              visibleRequests.length === 0 && serviceOrders.length === 0
                ? "You haven't requested a service yet."
                : "No service activity matches this filter."
            }
            action={
              visibleRequests.length === 0 && serviceOrders.length === 0
                ? "Browse services"
                : null
            }
            onClick={() => navigate("/services")}
          />
        ) : (
          <div className="mo-list">
            {filteredServiceActivity.map((activity) => {
              if (activity.type === "request") {
                const request = activity.data;
                const service = request.service || {};
                const maker = request.maker || {};
                const status = statusClass(request.status);

                const emailSubject = `HunarHub service request: ${
                  service.title || "Service"
                }`;

                const emailBody = `Hello ${
                  maker.name || maker.storeName || "Maker"
                },

I am contacting you regarding my service request for ${
                  service.title || "your service"
                }.

Request details:
${request.requirements || "Not provided"}

Thank you.`;

                const emailLink = maker.email
                  ? `mailto:${maker.email}?subject=${encodeURIComponent(
                      emailSubject
                    )}&body=${encodeURIComponent(emailBody)}`
                  : null;

                return (
                  <article
                    className="mo-card"
                    key={`request-${request._id}`}
                  >
                    <div className="mo-card-head mo-service-head">
                      <Thumb
                        src={service.images?.[0]}
                        name={service.title || "Service"}
                      />

                      <div className="mo-grow">
                        <span className="mo-card-label">
                          SERVICE REQUEST
                        </span>

                        <h3>{service.title || "Service request"}</h3>

                        <p>
                          {maker.storeName || maker.name || "Local maker"}
                        </p>
                      </div>

                      <Status value={request.status} />
                    </div>

                    <p className="mo-requirements">
                      {request.requirements}
                    </p>

                    <dl className="mo-details">
                      <div>
                        <dt>Budget</dt>
                        <dd>
                          {request.budget != null
                            ? price(request.budget)
                            : "Not specified"}
                        </dd>
                      </div>

                      <div>
                        <dt>Requested on</dt>
                        <dd>{date(request.createdAt)}</dd>
                      </div>
                    </dl>

                    {request.referenceImages?.length > 0 && (
                      <div className="mo-attachments">
                        {request.referenceImages.map((image, index) => (
                          <a
                            key={index}
                            href={imageUrl(image)}
                            target="_blank"
                            rel="noreferrer"
                          >
                            <img
                              src={imageUrl(image)}
                              alt={`Attachment ${index + 1}`}
                            />
                          </a>
                        ))}
                      </div>
                    )}

                    <div className="mo-card-foot">
                      <p className="mo-note">
                        {NOTES[status] ||
                          "Your request is being updated."}
                      </p>

                      {status === "accepted" &&
                        (emailLink ? (
                          <a
                            className="mo-button primary mo-email-button"
                            href={emailLink}
                          >
                            Email maker
                          </a>
                        ) : (
                          <span className="mo-email-unavailable">
                            Maker email unavailable
                          </span>
                        ))}
                    </div>
                  </article>
                );
              }

              // SERVICE ORDER CARD
              const order = activity.data;
              const service = order.service || {};
              const maker = order.maker || {};
              const paid = order.paymentStatus === "paid";

              const serviceStatus = statusClass(
                order.serviceStatus || "awaiting_payment"
              );

              const trackingOpen = expandedServiceId === order._id;

              const deliveryStatus = order.deliveryStatus || "not_started";

              return (
                <article
                  className="mo-card"
                  key={`service-order-${order._id}`}
                >
                  <div className="mo-card-head mo-service-head">
                    <Thumb
                      src={service.images?.[0]}
                      name={service.title || "Service"}
                    />

                    <div className="mo-grow">
                      <span className="mo-card-label">
                        SERVICE ORDER
                      </span>

                      <h3>{service.title || "Service order"}</h3>

                      <p>
                        {maker.storeName || maker.name || "Local maker"}
                      </p>

                      <p>Order #{order.orderNumber}</p>
                    </div>

                    <Status value={order.paymentStatus} />
                  </div>

                  <dl className="mo-details">
                    <div>
                      <dt>Agreed amount</dt>
                      <dd>{price(order.amount)}</dd>
                    </div>

                    <div>
                      <dt>Service progress</dt>
                      <dd>
                        {String(serviceStatus)
                          .replace(/_/g, " ")
                          .replace(/^./, (c) => c.toUpperCase())}
                      </dd>
                    </div>

                    <div>
                      <dt>Delivery status</dt>
                      <dd>
                        {String(deliveryStatus)
                          .replace(/_/g, " ")
                          .replace(/^./, (c) => c.toUpperCase())}
                      </dd>
                    </div>

                    <div>
                      <dt>Order created</dt>
                      <dd>{date(order.createdAt)}</dd>
                    </div>

                    {order.paidAt && (
                      <div>
                        <dt>Payment date</dt>
                        <dd>{date(order.paidAt)}</dd>
                      </div>
                    )}

                    {order.deliveryUpdatedAt && (
                      <div>
                        <dt>Delivery updated</dt>
                        <dd>{date(order.deliveryUpdatedAt)}</dd>
                      </div>
                    )}
                  </dl>

                  <div className="mo-card-foot">
                    <p className="mo-note">
                      {deliveryStatus === "delivered"
                        ? "Your order has been delivered."
                        : paid
                        ? "Your payment has been confirmed."
                        : "Complete the payment to proceed with your service."}
                    </p>

                    <div className="mo-service-actions">
                      <button
                        className="mo-button"
                        aria-expanded={trackingOpen}
                        onClick={() =>
                          setExpandedServiceId(
                            trackingOpen ? null : order._id
                          )
                        }
                      >
                        {trackingOpen ? "Hide tracking" : "Track service"}
                      </button>

                      {!paid && (
                        <button
                          className="mo-button primary"
                          disabled={processingPaymentId !== null}
                          onClick={() => handleServicePayment(order)}
                        >
                          {processingPaymentId === order._id
                            ? "Processing..."
                            : "Pay now"}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* SIX-STAGE SERVICE AND DELIVERY TRACKING */}
                  {trackingOpen && (
                    <section className="mo-service-tracking">
                      <h4>Service & delivery tracking</h4>

                      <p className="mo-tracking-subtitle">
                        Follow your service progress and delivery updates.
                      </p>

                      <ol className="mo-service-tracking-steps">
                        {DELIVERY_STEPS.map((label, index) => {
                          const state = getDeliveryTrackingState(
                            order,
                            index
                          );

                          return (
                            <li
                              key={label}
                              className={`mo-service-track-step ${state}`}
                              aria-current={
                                state === "current" ? "step" : undefined
                              }
                            >
                              <span className="mo-track-indicator">
                                {state === "done" ? "✓" : index + 1}
                              </span>

                              <div className="mo-track-content">
                                <strong>{label}</strong>

                                <p>
                                  {getDeliveryTrackingDetail(order, index)}
                                </p>
                              </div>
                            </li>
                          );
                        })}
                      </ol>

                      {order.deliveryNote && (
                        <div className="mo-delivery-note">
                          <strong>Latest delivery update</strong>
                          <p>{order.deliveryNote}</p>
                        </div>
                      )}
                    </section>
                  )}
                </article>
              );
            })}
          </div>
        ))}
    </main>
  );
}
