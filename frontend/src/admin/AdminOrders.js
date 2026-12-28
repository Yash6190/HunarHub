
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { API_URL } from "../config/api";
import "./Admin.css";

const statuses = [
  "placed",
  "confirmed",
  "processing",
  "shipped",
  "out_for_delivery",
  "delivered",
  "cancelled",
];

function formatPrice(price) {
  return `₹${Number(price || 0).toLocaleString("en-IN")}`;
}

function formatDate(date) {
  if (!date) return "—";

  return new Date(date).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function readableStatus(status = "") {
  return status.replaceAll("_", " ");
}

export default function AdminOrders() {
  const { token, user } = useAuth();

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [updatingId, setUpdatingId] = useState(null);

  const fetchOrders = useCallback(async () => {
    if (!token) {
      setError("Please log in as an administrator.");
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError("");

      const response = await fetch(`${API_URL}/orders/admin/all`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message || "Unable to load orders.");
      }

      const orderList = Array.isArray(data)
        ? data
        : data.orders || [];

      setOrders(orderList);

      setSelectedOrder((previous) => {
        if (!previous) return null;

        return (
          orderList.find((order) => order._id === previous._id) || previous
        );
      });
    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const filteredOrders = useMemo(() => {
    return orders.filter((order) => {
      const customerName = order.customer?.name || "";
      const customerEmail = order.customer?.email || "";
      const mobile =
        order.customer?.mobile ||
        order.deliveryAddress?.mobile ||
        "";

      const matchesSearch = [
        order.orderNumber,
        customerName,
        customerEmail,
        mobile,
      ]
        .filter(Boolean)
        .some((value) =>
          String(value).toLowerCase().includes(search.toLowerCase())
        );

      const matchesStatus =
        statusFilter === "all" || order.orderStatus === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [orders, search, statusFilter]);

  const stats = useMemo(() => {
    return {
      total: orders.length,
      placed: orders.filter((o) => o.orderStatus === "placed").length,
      processing: orders.filter(
        (o) => ["confirmed", "processing"].includes(o.orderStatus)
      ).length,
      shipped: orders.filter(
        (o) =>
          ["shipped", "out_for_delivery"].includes(o.orderStatus)
      ).length,
      delivered: orders.filter((o) => o.orderStatus === "delivered").length,
    };
  }, [orders]);

  const updateOrderStatus = async (orderId, newStatus) => {
    if (!newStatus || updatingId) return;

    const confirmed = window.confirm(
      `Change this order's status to "${readableStatus(newStatus)}"?`
    );

    if (!confirmed) return;

    try {
      setUpdatingId(orderId);
      setError("");

      const response = await fetch(
        `${API_URL}/orders/admin/${orderId}/status`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ status: newStatus }),
        }
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message || "Unable to update order status.");
      }

      await fetchOrders();

      const updatedOrder = data.order;

      if (updatedOrder) {
        setSelectedOrder(updatedOrder);
      } else {
        setSelectedOrder((previous) =>
          previous?._id === orderId
            ? { ...previous, orderStatus: newStatus }
            : previous
        );
      }
    } catch (err) {
      setError(err.message || "Status update failed.");
    } finally {
      setUpdatingId(null);
    }
  };

  if (user?.role !== "admin") {
    return (
      <div className="admin-orders-page">
        <div className="admin-orders-message">
          <h2>Access denied</h2>
          <p>Only administrators can manage orders.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-orders-page">

      <div className="admin-orders-heading">
        <div>
          <span>ORDER MANAGEMENT</span>
          <h1>Orders</h1>
          <p>Monitor customer purchases and manage delivery progress.</p>
        </div>

        <button onClick={fetchOrders} disabled={loading}>
          ↻ Refresh
        </button>
      </div>

      {error && (
        <div className="admin-orders-error">
          {error}
        </div>
      )}

      {/* STATISTICS */}
      <div className="admin-order-stats">

        <div className="admin-order-stat">
          <span>Total orders</span>
          <strong>{stats.total}</strong>
        </div>

        <div className="admin-order-stat">
          <span>New orders</span>
          <strong>{stats.placed}</strong>
        </div>

        <div className="admin-order-stat">
          <span>Processing</span>
          <strong>{stats.processing}</strong>
        </div>

        <div className="admin-order-stat">
          <span>In transit</span>
          <strong>{stats.shipped}</strong>
        </div>

        <div className="admin-order-stat">
          <span>Delivered</span>
          <strong>{stats.delivered}</strong>
        </div>

      </div>

      {/* ORDERS TABLE */}
      <div className="admin-orders-panel">

        <div className="admin-orders-toolbar">
          <div>
            <h2>All orders</h2>
            <p>{filteredOrders.length} records found</p>
          </div>

          <div className="admin-orders-filters">

            <input
              type="search"
              placeholder="Search order, customer or mobile..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All statuses</option>

              {statuses.map((status) => (
                <option value={status} key={status}>
                  {readableStatus(status)}
                </option>
              ))}
            </select>

          </div>
        </div>

        {loading ? (
          <div className="admin-orders-message">Loading orders...</div>
        ) : filteredOrders.length === 0 ? (
          <div className="admin-orders-message">
            <h3>No orders found</h3>
            <p>Orders will appear here when customers place them.</p>
          </div>
        ) : (
          <div className="admin-orders-table-wrapper">
            <table className="admin-orders-table">

              <thead>
                <tr>
                  <th>Order ID</th>
                  <th>Customer</th>
                  <th>Date</th>
                  <th>Items</th>
                  <th>Total</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>

              <tbody>
                {filteredOrders.map((order) => (
                  <tr key={order._id}>

                    <td>
                      <strong>{order.orderNumber || order._id}</strong>
                    </td>

                    <td>
                      <strong>{order.customer?.name || order.deliveryAddress?.fullName || "Customer"}</strong>
                      <small>{order.customer?.email || ""}</small>
                    </td>

                    <td>{formatDate(order.createdAt)}</td>

                    <td>{order.items?.length || 0}</td>

                    <td>
                      <strong>{formatPrice(order.totalAmount)}</strong>
                    </td>

                    <td>
                      <span className={`admin-order-status ${order.orderStatus}`}>
                        {readableStatus(order.orderStatus)}
                      </span>
                    </td>

                    <td>
                      <button
                        className="admin-order-view"
                        onClick={() => setSelectedOrder(order)}
                      >
                        View details
                      </button>
                    </td>

                  </tr>
                ))}
              </tbody>

            </table>
          </div>
        )}

      </div>

      {/* ORDER DETAILS MODAL */}
      {selectedOrder && (
        <div
          className="admin-order-modal-backdrop"
          onClick={() => setSelectedOrder(null)}
        >
          <div
            className="admin-order-modal"
            onClick={(e) => e.stopPropagation()}
          >

            <div className="admin-order-modal-header">
              <div>
                <span>ORDER DETAILS</span>
                <h2>{selectedOrder.orderNumber || selectedOrder._id}</h2>
              </div>

              <button onClick={() => setSelectedOrder(null)}>
                ×
              </button>
            </div>

            <div className="admin-order-modal-body">

              <div className="admin-order-info-grid">

                <div>
                  <span>Customer</span>
                  <strong>
                    {selectedOrder.customer?.name ||
                      selectedOrder.deliveryAddress?.fullName ||
                      "Customer"}
                  </strong>
                </div>

                <div>
                  <span>Email</span>
                  <strong>
                    {selectedOrder.customer?.email ||
                      selectedOrder.deliveryAddress?.email ||
                      "—"}
                  </strong>
                </div>

                <div>
                  <span>Mobile</span>
                  <strong>
                    {selectedOrder.customer?.mobile ||
                      selectedOrder.deliveryAddress?.mobile ||
                      "—"}
                  </strong>
                </div>

                <div>
                  <span>Order date</span>
                  <strong>{formatDate(selectedOrder.createdAt)}</strong>
                </div>

              </div>

              <div className="admin-order-section">
                <h3>Delivery address</h3>
                <p>
                  {selectedOrder.deliveryAddress?.fullName}
                  <br />
                  {selectedOrder.deliveryAddress?.address}
                  <br />
                  {selectedOrder.deliveryAddress?.landmark && (
                    <>
                      {selectedOrder.deliveryAddress.landmark}
                      <br />
                    </>
                  )}
                  {selectedOrder.deliveryAddress?.city},{" "}
                  {selectedOrder.deliveryAddress?.state} -{" "}
                  {selectedOrder.deliveryAddress?.pincode}
                </p>
              </div>

              <div className="admin-order-section">
                <h3>Products</h3>

                {(selectedOrder.items || []).map((item, index) => (
                  <div className="admin-order-product" key={item._id || index}>
                    <div>
                      <strong>{item.name}</strong>
                      <small>Quantity: {item.quantity}</small>
                      <small>Maker: {item.maker?.name || "—"}</small>
                    </div>

                    <strong>
                      {formatPrice(item.price * item.quantity)}
                    </strong>
                  </div>
                ))}
              </div>

              <div className="admin-order-section">
                <h3>Payment summary</h3>

                <div className="admin-order-summary-row">
                  <span>Subtotal</span>
                  <strong>{formatPrice(selectedOrder.subtotal)}</strong>
                </div>

                <div className="admin-order-summary-row">
                  <span>Delivery</span>
                  <strong>{formatPrice(selectedOrder.deliveryCharge)}</strong>
                </div>

                <div className="admin-order-summary-row admin-order-grand-total">
                  <span>Total</span>
                  <strong>{formatPrice(selectedOrder.totalAmount)}</strong>
                </div>

                <p>
                  Method: {selectedOrder.paymentMethod || "COD"} ·
                  Payment: {selectedOrder.paymentStatus || "pending"}
                </p>
              </div>

              <div className="admin-order-section">
                <h3>Update delivery status</h3>

                <div className="admin-order-status-update">
                  <select
                    value={selectedOrder.orderStatus}
                    disabled={
                      updatingId === selectedOrder._id ||
                      ["delivered", "cancelled"].includes(selectedOrder.orderStatus)
                    }
                    onChange={(e) =>
                      updateOrderStatus(selectedOrder._id, e.target.value)
                    }
                  >
                    {statuses.map((status) => (
                      <option
                        key={status}
                        value={status}
                        disabled={
                          status !== selectedOrder.orderStatus &&
                          statuses.indexOf(status) <
                            statuses.indexOf(selectedOrder.orderStatus)
                        }
                      >
                        {readableStatus(status)}
                      </option>
                    ))}
                  </select>

                  {updatingId === selectedOrder._id && (
                    <span>Updating...</span>
                  )}
                </div>

                {["delivered", "cancelled"].includes(selectedOrder.orderStatus) && (
                  <small>
                    This order has reached a final status and cannot be changed.
                  </small>
                )}
              </div>

              <div className="admin-order-section">
                <h3>Tracking history</h3>

                {(selectedOrder.tracking || []).length === 0 ? (
                  <p>No tracking history available.</p>
                ) : (
                  [...selectedOrder.tracking]
                    .reverse()
                    .map((event, index) => (
                      <div className="admin-order-history" key={event._id || index}>
                        <strong>{readableStatus(event.status)}</strong>
                        <p>{event.message}</p>
                        <small>{formatDate(event.date)}</small>
                      </div>
                    ))
                )}
              </div>

            </div>
          </div>
        </div>
      )}

    </div>
  );
}
