
import React, { useEffect, useMemo, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { API_URL, SERVER_URL } from "../config/api";
import "./css/MakerOrders.css";

const CLOSED = ["delivered", "cancelled"];

const STATUS_FILTERS = [
  ["all", "All"],
  ["open", "Open"],
  ["delivered", "Delivered"],
  ["cancelled", "Cancelled"],
];

const PAYMENT_FILTERS = [
  ["all", "All payments"],
  ["paid", "Paid"],
  ["pending", "Pending"],
  ["failed", "Failed"],
  ["refunded", "Refunded"],
];

const rupees = (value) =>
  `₹${Number(value || 0).toLocaleString("en-IN")}`;

const imageUrl = (src) => {
  if (!src) return "";

  return src.startsWith("http")
    ? src
    : `${SERVER_URL}${src.startsWith("/") ? "" : "/"}${src}`;
};

const formatStatus = (status) =>
  String(status || "pending")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());

const formatDate = (value) =>
  value
    ? new Date(value).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "—";

const paymentStatusClass = (status) =>
  String(status || "pending").toLowerCase().replace(/\s+/g, "-");

export default function MakerOrders() {
  const { token } = useAuth();

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [filter, setFilter] = useState("all");
  const [paymentFilter, setPaymentFilter] = useState("all");
  const [search, setSearch] = useState("");

  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const fetchOrders = async () => {
      setLoading(true);
      setError("");

      try {
        const response = await fetch(
          `${API_URL}/orders/maker/received`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Unable to fetch orders.");
        }

        setOrders(data.orders || []);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    if (token) {
      fetchOrders();
    } else {
      setLoading(false);
    }
  }, [token, attempt]);

  const filteredOrders = useMemo(() => {
    return orders.filter((order) => {
      const orderStatus = String(order.orderStatus || "").toLowerCase();
      const paymentStatus = String(
        order.paymentStatus || "pending"
      ).toLowerCase();

      const customerName = order.customer?.name || "";
      const orderNumber = order.orderNumber || "";

      const matchesStatus =
        filter === "all" ||
        (filter === "open" && !CLOSED.includes(orderStatus)) ||
        orderStatus === filter;

      const matchesPayment =
        paymentFilter === "all" ||
        paymentStatus === paymentFilter;

      const matchesSearch =
        !search.trim() ||
        orderNumber.toLowerCase().includes(search.toLowerCase()) ||
        customerName.toLowerCase().includes(search.toLowerCase());

      return matchesStatus && matchesPayment && matchesSearch;
    });
  }, [orders, filter, paymentFilter, search]);

  const sales = orders
    .filter((order) => order.orderStatus !== "cancelled")
    .reduce(
      (sum, order) => sum + Number(order.makerSubtotal || 0),
      0
    );

  const stats = [
    ["Total orders", orders.length],
    ["Open orders", orders.filter(
      (order) => !CLOSED.includes(order.orderStatus)
    ).length],
    ["Paid orders", orders.filter(
      (order) => order.paymentStatus === "paid"
    ).length],
    ["Order value", rupees(sales)],
  ];

  if (loading) {
    return (
      <main className="maker-orders maker-orders-message">
        Loading your orders...
      </main>
    );
  }

  if (error) {
    return (
      <div className="maker-orders maker-orders-message" role="alert">
        <p>{error}</p>
        <button onClick={() => setAttempt((previous) => previous + 1)}>
          Try again
        </button>
      </div>
    );
  }

  return (
    <main className="maker-orders">
      <header className="maker-orders-header">
        <h1>
          Orders <em>received</em>
        </h1>
        <p>Keep track of purchases made from your shop.</p>
      </header>

      {/* ORDER SUMMARY */}

      <div className="maker-orders-summary">
        {stats.map(([label, value]) => (
          <div key={label}>
            <span>{label}</span>
            <strong>{value}</strong>
          </div>
        ))}
      </div>

      {/* SEARCH */}

      <div className="maker-orders-search">
        <input
          type="search"
          placeholder="Search by order number or customer..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          aria-label="Search orders"
        />
      </div>

      {/* ORDER STATUS FILTER */}

      <div className="maker-orders-filter-section">
        <span className="maker-orders-filter-label">
          Order status
        </span>

        <div className="maker-orders-filters">
          {STATUS_FILTERS.map(([id, label]) => {
            const count = orders.filter((order) => {
              const status = String(
                order.orderStatus || ""
              ).toLowerCase();

              return (
                id === "all" ||
                (id === "open" && !CLOSED.includes(status)) ||
                status === id
              );
            }).length;

            return (
              <button
                key={id}
                className={filter === id ? "active" : ""}
                aria-pressed={filter === id}
                onClick={() => setFilter(id)}
              >
                {label} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* PAYMENT STATUS FILTER */}

      <div className="maker-orders-filter-section">
        <span className="maker-orders-filter-label">
          Payment status
        </span>

        <div className="maker-orders-filters">
          {PAYMENT_FILTERS.map(([id, label]) => {
            const count = orders.filter((order) => {
              const status = String(
                order.paymentStatus || "pending"
              ).toLowerCase();

              return id === "all" || status === id;
            }).length;

            return (
              <button
                key={id}
                className={paymentFilter === id ? "active" : ""}
                aria-pressed={paymentFilter === id}
                onClick={() => setPaymentFilter(id)}
              >
                {label} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* RESULTS */}

      <div className="maker-orders-results">
        <h2>Customer orders</h2>
        <span>
          {filteredOrders.length}{" "}
          {filteredOrders.length === 1 ? "order" : "orders"}
        </span>
      </div>

      {filteredOrders.length === 0 ? (
        <div className="maker-orders-empty">
          <h2>
            {orders.length === 0
              ? "No orders yet"
              : "No matching orders"}
          </h2>

          <p>
            {orders.length === 0
              ? "When customers buy your products, their orders will appear here."
              : "Try changing your filters or search term."}
          </p>

          {(filter !== "all" ||
            paymentFilter !== "all" ||
            search) && (
            <button
              onClick={() => {
                setFilter("all");
                setPaymentFilter("all");
                setSearch("");
              }}
            >
              Clear filters
            </button>
          )}
        </div>
      ) : (
        <div className="maker-orders-list">
          {filteredOrders.map((order) => {
            const customer = order.customer?.name || "Customer";

            return (
              <article className="maker-order-card" key={order._id}>
                {/* ORDER HEADER */}

                <div className="maker-order-top">
                  <div>
                    <span className="maker-order-label">
                      PRODUCT ORDER
                    </span>

                    <h3>{order.orderNumber}</h3>

                    <span>
                      {customer} · {formatDate(order.createdAt)}
                    </span>
                  </div>

                  <div className="maker-order-statuses">
                    <span
                      className={`order-status ${paymentStatusClass(
                        order.orderStatus
                      )}`}
                    >
                      {formatStatus(order.orderStatus)}
                    </span>

                    <span
                      className={`payment-status ${paymentStatusClass(
                        order.paymentStatus
                      )}`}
                    >
                      {formatStatus(order.paymentStatus)}
                    </span>
                  </div>
                </div>

                {/* ORDER ITEMS */}

                <div className="maker-order-items">
                  {(order.items || []).map((item, index) => (
                    <div
                      className="maker-order-item"
                      key={item._id || index}
                    >
                      {item.image ? (
                        <img
                          src={imageUrl(item.image)}
                          alt={item.name || "Product"}
                        />
                      ) : (
                        <span
                          className="maker-order-noimage"
                          aria-hidden="true"
                        >
                          {item.name?.charAt(0) || "P"}
                        </span>
                      )}

                      <div className="maker-order-item-info">
                        <strong>{item.name}</strong>
                        <span>
                          {item.quantity} × {rupees(item.price)}
                        </span>
                      </div>

                      <strong className="maker-order-item-total">
                        {rupees(
                          Number(item.price || 0) *
                          Number(item.quantity || 1)
                        )}
                      </strong>
                    </div>
                  ))}
                </div>

                {/* ORDER FOOTER */}

                <div className="maker-order-bottom">
                  <span>Your product total</span>
                  <strong>{rupees(order.makerSubtotal)}</strong>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
