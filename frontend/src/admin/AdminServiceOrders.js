
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { API_URL, SERVER_URL } from "../config/api";
import "./Admin.css";

const formatDate = (date) => {
  if (!date) return "—";

  return new Date(date).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const formatAmount = (amount) =>
  `₹${Number(amount || 0).toLocaleString("en-IN")}`;

const paymentLabels = {
  pending: "Pending",
  paid: "Paid",
  failed: "Failed",
  refunded: "Refunded",
};

const serviceLabels = {
  awaiting_payment: "Awaiting Payment",
  ready_to_start: "Ready to Start",
  in_progress: "In Progress",
  completed: "Completed",
};

const deliveryLabels = {
  not_started: "Not Started",
  dispatched: "Dispatched",
  in_transit: "In Transit",
  delivered: "Delivered",
};

const nextDeliveryStatus = {
  not_started: "dispatched",
  dispatched: "in_transit",
  in_transit: "delivered",
};

export default function AdminServiceOrders() {
  const { token } = useAuth();

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [search, setSearch] = useState("");
  const [paymentFilter, setPaymentFilter] = useState("all");
  const [serviceFilter, setServiceFilter] = useState("all");
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [deliveryNote, setDeliveryNote] = useState("");
  const [updatingDelivery, setUpdatingDelivery] = useState(false);

  const fetchOrders = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await fetch(
        `${API_URL}/admin/service-orders`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Failed to fetch service orders."
        );
      }

      setOrders(data.orders || []);

      if (selectedOrder) {
        const updatedOrder = (data.orders || []).find(
          (order) => order._id === selectedOrder._id
        );

        if (updatedOrder) {
          setSelectedOrder(updatedOrder);
        }
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) fetchOrders();
  }, [token]);

  const filteredOrders = useMemo(() => {
    const query = search.trim().toLowerCase();

    return orders.filter((order) => {
      const searchable = [
        order.orderNumber,
        order.customer?.name,
        order.customer?.email,
        order.maker?.name,
        order.maker?.email,
        order.service?.title,
        order.service?.category,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      const matchesSearch = searchable.includes(query);

      const matchesPayment =
        paymentFilter === "all" ||
        order.paymentStatus === paymentFilter;

      const matchesService =
        serviceFilter === "all" ||
        order.serviceStatus === serviceFilter;

      return matchesSearch && matchesPayment && matchesService;
    });
  }, [orders, search, paymentFilter, serviceFilter]);

  const stats = useMemo(
    () => ({
      total: orders.length,
      paid: orders.filter((order) => order.paymentStatus === "paid").length,
      pending: orders.filter(
        (order) => order.paymentStatus === "pending"
      ).length,
      completed: orders.filter(
        (order) => order.serviceStatus === "completed"
      ).length,
    }),
    [orders]
  );

  const getPaymentClass = (status) => {
    if (status === "paid") return "success";
    if (status === "failed" || status === "refunded") return "danger";
    return "warning";
  };

  const getServiceClass = (status) => {
    if (status === "completed") return "success";
    if (status === "in_progress") return "info";
    if (status === "ready_to_start") return "warning";
    return "neutral";
  };

  const getDeliveryClass = (status) => {
    if (status === "delivered") return "success";
    if (status === "in_transit" || status === "dispatched") return "info";
    return "neutral";
  };

  const handleDeliveryUpdate = async () => {
    if (!selectedOrder) return;

    const newStatus =
      nextDeliveryStatus[selectedOrder.deliveryStatus || "not_started"];

    if (!newStatus) return;

    try {
      setUpdatingDelivery(true);
      setError("");
      setSuccess("");

      const response = await fetch(
        `${API_URL}/service-orders/${selectedOrder._id}/delivery`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            deliveryStatus: newStatus,
            deliveryNote,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to update delivery status."
        );
      }

      setSuccess("Delivery status updated successfully.");
      setDeliveryNote("");

      await fetchOrders();

    } catch (err) {
      setError(err.message);
    } finally {
      setUpdatingDelivery(false);
    }
  };

  const openOrderDetails = (order) => {
    setSelectedOrder(order);
    setDeliveryNote("");
    setError("");
    setSuccess("");
  };

  return (
    <div className="admin-orders-page">
      <div className="admin-orders-heading">
        <div>
          <span className="admin-eyebrow">
            MARKETPLACE MANAGEMENT
          </span>
          <h1>Service Orders</h1>
          <p>
            Monitor service bookings, payments, work progress and deliveries.
          </p>
        </div>
      </div>

      {error && (
        <div className="admin-orders-error">{error}</div>
      )}

      {success && (
        <div className="admin-orders-success">{success}</div>
      )}

      <div className="admin-order-stats">
        <div className="admin-order-stat">
          <span>Total Orders</span>
          <strong>{stats.total}</strong>
        </div>

        <div className="admin-order-stat">
          <span>Paid Orders</span>
          <strong>{stats.paid}</strong>
        </div>

        <div className="admin-order-stat">
          <span>Pending Payments</span>
          <strong>{stats.pending}</strong>
        </div>

        <div className="admin-order-stat">
          <span>Completed Services</span>
          <strong>{stats.completed}</strong>
        </div>
      </div>

      <div className="admin-orders-panel">
        <div className="admin-orders-toolbar">
          <div>
            <h2>All Service Orders</h2>
            <p>{filteredOrders.length} orders found</p>
          </div>

          <div className="admin-orders-filters">
            <input
              type="text"
              placeholder="Search orders..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />

            <select
              value={paymentFilter}
              onChange={(e) => setPaymentFilter(e.target.value)}
            >
              <option value="all">All Payments</option>
              <option value="pending">Pending</option>
              <option value="paid">Paid</option>
              <option value="failed">Failed</option>
              <option value="refunded">Refunded</option>
            </select>

            <select
              value={serviceFilter}
              onChange={(e) => setServiceFilter(e.target.value)}
            >
              <option value="all">All Service Status</option>
              <option value="awaiting_payment">Awaiting Payment</option>
              <option value="ready_to_start">Ready to Start</option>
              <option value="in_progress">In Progress</option>
              <option value="completed">Completed</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="admin-orders-message">
            Loading service orders...
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="admin-orders-message">
            No service orders found.
          </div>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-orders-table">
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Service</th>
                  <th>Customer</th>
                  <th>Maker</th>
                  <th>Amount</th>
                  <th>Payment</th>
                  <th>Progress</th>
                  <th>Delivery</th>
                  <th>Action</th>
                </tr>
              </thead>

              <tbody>
                {filteredOrders.map((order) => (
                  <tr key={order._id}>
                    <td>
                      <strong>
                        {order.orderNumber || order._id.slice(-8)}
                      </strong>
                      <small>{formatDate(order.createdAt)}</small>
                    </td>

                    <td>
                      <strong>
                        {order.service?.title || "Service unavailable"}
                      </strong>
                      <small>{order.service?.category || "—"}</small>
                    </td>

                    <td>
                      {order.customer?.name || "—"}
                      <small>{order.customer?.email || ""}</small>
                    </td>

                    <td>
                      {order.maker?.name || "—"}
                      <small>{order.maker?.email || ""}</small>
                    </td>

                    <td>
                      <strong>{formatAmount(order.amount)}</strong>
                    </td>

                    <td>
                      <span className={`admin-order-status ${getPaymentClass(order.paymentStatus)}`}>
                        {paymentLabels[order.paymentStatus] || order.paymentStatus}
                      </span>
                    </td>

                    <td>
                      <span className={`admin-order-status ${getServiceClass(order.serviceStatus)}`}>
                        {serviceLabels[order.serviceStatus] || order.serviceStatus}
                      </span>
                    </td>

                    <td>
                      <span className={`admin-order-status ${getDeliveryClass(order.deliveryStatus || "not_started")}`}>
                        {deliveryLabels[order.deliveryStatus || "not_started"]}
                      </span>
                    </td>

                    <td>
                      <button
                        type="button"
                        className="admin-order-view"
                        onClick={() => openOrderDetails(order)}
                      >
                        View Details
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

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
                <span className="admin-eyebrow">
                  SERVICE ORDER DETAILS
                </span>
                <h2>
                  {selectedOrder.orderNumber ||
                    selectedOrder._id.slice(-8)}
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                aria-label="Close details"
              >
                ×
              </button>
            </div>

            <div className="admin-order-modal-body">
              <section className="admin-order-section">
                <h3>Service Information</h3>
                <p>
                  <strong>Service:</strong>{" "}
                  {selectedOrder.service?.title || "—"}
                </p>
                <p>
                  <strong>Category:</strong>{" "}
                  {selectedOrder.service?.category || "—"}
                </p>
                <p>
                  <strong>Order Date:</strong>{" "}
                  {formatDate(selectedOrder.createdAt)}
                </p>
              </section>

              <div className="admin-order-info-grid">
                <section className="admin-order-section">
                  <h3>Customer</h3>
                  <p>{selectedOrder.customer?.name || "—"}</p>
                  <p>{selectedOrder.customer?.email || "—"}</p>
                </section>

                <section className="admin-order-section">
                  <h3>Maker</h3>
                  <p>{selectedOrder.maker?.name || "—"}</p>
                  <p>{selectedOrder.maker?.email || "—"}</p>
                </section>
              </div>

              <section className="admin-order-section">
                <h3>Customer Requirements</h3>
                <p>
                  {selectedOrder.serviceRequest?.requirements ||
                    "No requirements provided."}
                </p>

                {selectedOrder.serviceRequest?.preferredDate && (
                  <p>
                    <strong>Preferred Date:</strong>{" "}
                    {formatDate(selectedOrder.serviceRequest.preferredDate)}
                  </p>
                )}

                {selectedOrder.serviceRequest?.budget != null && (
                  <p>
                    <strong>Customer Budget:</strong>{" "}
                    {formatAmount(selectedOrder.serviceRequest.budget)}
                  </p>
                )}
              </section>

              {selectedOrder.serviceRequest?.referenceImages?.length > 0 && (
                <section className="admin-order-section">
                  <h3>Reference Images</h3>
                  <div className="admin-service-reference-images">
                    {selectedOrder.serviceRequest.referenceImages.map(
                      (image, index) => (
                        <a
                          key={`${image}-${index}`}
                          href={`${SERVER_URL}${image}`}
                          target="_blank"
                          rel="noreferrer"
                        >
                          <img
                            src={`${SERVER_URL}${image}`}
                            alt={`Customer reference ${index + 1}`}
                          />
                        </a>
                      )
                    )}
                  </div>
                </section>
              )}

              <section className="admin-order-section">
                <h3>Payment Information</h3>
                <p>
                  <strong>Amount:</strong>{" "}
                  {formatAmount(selectedOrder.amount)}
                </p>
                <p>
                  <strong>Payment Method:</strong>{" "}
                  {selectedOrder.paymentMethod || "—"}
                </p>
                <p>
                  <strong>Payment Status:</strong>{" "}
                  {paymentLabels[selectedOrder.paymentStatus] ||
                    selectedOrder.paymentStatus}
                </p>
                <p>
                  <strong>Payment Date:</strong>{" "}
                  {formatDate(selectedOrder.paidAt)}
                </p>

                {selectedOrder.razorpayPaymentId && (
                  <p>
                    <strong>Payment ID:</strong>{" "}
                    {selectedOrder.razorpayPaymentId}
                  </p>
                )}
              </section>

              <section className="admin-order-section">
                <h3>Service Progress</h3>
                <span className={`admin-order-status ${getServiceClass(selectedOrder.serviceStatus)}`}>
                  {serviceLabels[selectedOrder.serviceStatus] ||
                    selectedOrder.serviceStatus}
                </span>
              </section>

              <section className="admin-order-section admin-delivery-management">
                <h3>Delivery Management</h3>

                <p>
                  <strong>Current Status:</strong>{" "}
                  <span className={`admin-order-status ${getDeliveryClass(selectedOrder.deliveryStatus || "not_started")}`}>
                    {deliveryLabels[selectedOrder.deliveryStatus || "not_started"]}
                  </span>
                </p>

                {selectedOrder.deliveryUpdatedAt && (
                  <p>
                    <strong>Last Updated:</strong>{" "}
                    {formatDate(selectedOrder.deliveryUpdatedAt)}
                  </p>
                )}

                {selectedOrder.deliveryNote && (
                  <p>
                    <strong>Admin Note:</strong>{" "}
                    {selectedOrder.deliveryNote}
                  </p>
                )}

                {selectedOrder.serviceStatus !== "completed" ? (
                  <p className="admin-delivery-info">
                    Delivery management becomes available after the maker
                    completes the service.
                  </p>
                ) : selectedOrder.deliveryStatus === "delivered" ? (
                  <p className="admin-delivery-info">
                    This order has been successfully marked as delivered.
                  </p>
                ) : (
                  <>
                    <p>
                      <strong>Next Status:</strong>{" "}
                      {deliveryLabels[
                        nextDeliveryStatus[
                          selectedOrder.deliveryStatus || "not_started"
                        ]
                      ]}
                    </p>

                    <label
                      className="admin-delivery-label"
                      htmlFor="deliveryNote"
                    >
                      Delivery Note (Optional)
                    </label>

                    <textarea
                      id="deliveryNote"
                      value={deliveryNote}
                      onChange={(e) => setDeliveryNote(e.target.value)}
                      placeholder="Add a delivery update for the customer..."
                      rows={3}
                    />

                    <button
                      type="button"
                      className="admin-order-view admin-delivery-update"
                      onClick={handleDeliveryUpdate}
                      disabled={
                        updatingDelivery ||
                        selectedOrder.paymentStatus !== "paid"
                      }
                    >
                      {updatingDelivery
                        ? "Updating..."
                        : `Mark as ${
                            deliveryLabels[
                              nextDeliveryStatus[
                                selectedOrder.deliveryStatus || "not_started"
                              ]
                            ]
                          }`}
                    </button>

                    {selectedOrder.paymentStatus !== "paid" && (
                      <p className="admin-delivery-info">
                        Delivery updates require confirmed payment.
                      </p>
                    )}
                  </>
                )}
              </section>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
