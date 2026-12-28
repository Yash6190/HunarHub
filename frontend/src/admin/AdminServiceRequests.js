
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { API_URL, SERVER_URL } from "../config/api";
import "./Admin.css";

const statusLabels = {
  pending: "Pending",
  accepted: "Accepted",
  rejected: "Rejected",
  completed: "Completed",
};

export default function AdminServiceRequests() {
  const { token } = useAuth();

  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedRequest, setSelectedRequest] = useState(null);

  useEffect(() => {
    const fetchRequests = async () => {
      try {
        setLoading(true);
        setError("");

        const response = await fetch(
          `${API_URL}/admin/service-requests`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.message || "Failed to fetch service requests."
          );
        }

        setRequests(data.requests || []);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    if (token) fetchRequests();
  }, [token]);

  const filteredRequests = useMemo(() => {
    const query = search.trim().toLowerCase();

    return requests.filter((request) => {
      const searchable = [
        request.service?.title,
        request.service?.category,
        request.customer?.name,
        request.customer?.email,
        request.maker?.name,
        request.maker?.email,
        request.requirements,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      const matchesSearch = searchable.includes(query);

      const matchesStatus =
        statusFilter === "all" ||
        request.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [requests, search, statusFilter]);

  const stats = useMemo(() => ({
    total: requests.length,
    pending: requests.filter((r) => r.status === "pending").length,
    accepted: requests.filter((r) => r.status === "accepted").length,
    rejected: requests.filter((r) => r.status === "rejected").length,
    completed: requests.filter((r) => r.status === "completed").length,
  }), [requests]);

  const getStatusClass = (status) => {
    if (status === "accepted" || status === "completed") {
      return "success";
    }

    if (status === "rejected") {
      return "danger";
    }

    return "warning";
  };

  const formatDate = (date) => {
    if (!date) return "—";

    return new Date(date).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  const formatAmount = (amount) => {
    if (amount == null) return "Not specified";

    return `₹${Number(amount).toLocaleString("en-IN")}`;
  };

  return (
    <div className="admin-orders-page">
      <div className="admin-orders-heading">
        <div>
          <span className="admin-eyebrow">
            MARKETPLACE MANAGEMENT
          </span>
          <h1>Service Requests</h1>
          <p>
            Monitor customer requests and maker responses.
          </p>
        </div>
      </div>

      {error && (
        <div className="admin-orders-error">
          {error}
        </div>
      )}

      <div className="admin-order-stats">
        <div className="admin-order-stat">
          <span>Total Requests</span>
          <strong>{stats.total}</strong>
        </div>

        <div className="admin-order-stat">
          <span>Pending</span>
          <strong>{stats.pending}</strong>
        </div>

        <div className="admin-order-stat">
          <span>Accepted</span>
          <strong>{stats.accepted}</strong>
        </div>

        <div className="admin-order-stat">
          <span>Rejected</span>
          <strong>{stats.rejected}</strong>
        </div>

        <div className="admin-order-stat">
          <span>Completed</span>
          <strong>{stats.completed}</strong>
        </div>
      </div>

      <div className="admin-orders-panel">
        <div className="admin-orders-toolbar">
          <div>
            <h2>All Service Requests</h2>
            <p>{filteredRequests.length} requests found</p>
          </div>

          <div className="admin-orders-filters">
            <input
              type="text"
              placeholder="Search requests..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="accepted">Accepted</option>
              <option value="rejected">Rejected</option>
              <option value="completed">Completed</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="admin-orders-message">
            Loading service requests...
          </div>
        ) : filteredRequests.length === 0 ? (
          <div className="admin-orders-message">
            No service requests found.
          </div>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-orders-table">
              <thead>
                <tr>
                  <th>Service</th>
                  <th>Customer</th>
                  <th>Maker</th>
                  <th>Budget</th>
                  <th>Preferred Date</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>

              <tbody>
                {filteredRequests.map((request) => (
                  <tr key={request._id}>
                    <td>
                      <strong>
                        {request.service?.title || "Service unavailable"}
                      </strong>
                      <small>
                        {request.service?.category || "—"}
                      </small>
                    </td>

                    <td>
                      {request.customer?.name || "—"}
                      <small>{request.customer?.email || ""}</small>
                    </td>

                    <td>
                      {request.maker?.name || "—"}
                      <small>{request.maker?.email || ""}</small>
                    </td>

                    <td>{formatAmount(request.budget)}</td>

                    <td>{formatDate(request.preferredDate)}</td>

                    <td>
                      <span
                        className={`admin-order-status ${getStatusClass(request.status)}`}
                      >
                        {statusLabels[request.status] || request.status}
                      </span>
                    </td>

                    <td>
                      <button
                        type="button"
                        className="admin-order-view"
                        onClick={() => setSelectedRequest(request)}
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

      {selectedRequest && (
        <div
          className="admin-order-modal-backdrop"
          onClick={() => setSelectedRequest(null)}
        >
          <div
            className="admin-order-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="admin-order-modal-header">
              <div>
                <span className="admin-eyebrow">
                  SERVICE REQUEST DETAILS
                </span>
                <h2>
                  {selectedRequest.service?.title || "Service Request"}
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setSelectedRequest(null)}
                aria-label="Close details"
              >
                ×
              </button>
            </div>

            <div className="admin-order-modal-body">
              <section className="admin-order-section">
                <h3>Request Information</h3>
                <p>
                  <strong>Category:</strong>{" "}
                  {selectedRequest.service?.category || "—"}
                </p>
                <p>
                  <strong>Submitted:</strong>{" "}
                  {formatDate(selectedRequest.createdAt)}
                </p>
                <p>
                  <strong>Status:</strong>{" "}
                  {statusLabels[selectedRequest.status] ||
                    selectedRequest.status}
                </p>
              </section>

              <div className="admin-order-info-grid">
                <section className="admin-order-section">
                  <h3>Customer</h3>
                  <p>{selectedRequest.customer?.name || "—"}</p>
                  <p>{selectedRequest.customer?.email || "—"}</p>
                </section>

                <section className="admin-order-section">
                  <h3>Assigned Maker</h3>
                  <p>{selectedRequest.maker?.name || "—"}</p>
                  <p>{selectedRequest.maker?.email || "—"}</p>
                </section>
              </div>

              <section className="admin-order-section">
                <h3>Customer Requirements</h3>
                <p>
                  {selectedRequest.requirements ||
                    "No requirements provided."}
                </p>

                <p>
                  <strong>Budget:</strong>{" "}
                  {formatAmount(selectedRequest.budget)}
                </p>

                <p>
                  <strong>Preferred Date:</strong>{" "}
                  {formatDate(selectedRequest.preferredDate)}
                </p>
              </section>

              {selectedRequest.referenceImages?.length > 0 && (
                <section className="admin-order-section">
                  <h3>Reference Images</h3>

                  <div className="admin-service-reference-images">
                    {selectedRequest.referenceImages.map(
                      (image, index) => (
                        <a
                          key={`${image}-${index}`}
                          href={`${SERVER_URL}${image}`}
                          target="_blank"
                          rel="noreferrer"
                        >
                          <img
                            src={`${SERVER_URL}${image}`}
                            alt={`Reference ${index + 1}`}
                          />
                        </a>
                      )
                    )}
                  </div>
                </section>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
