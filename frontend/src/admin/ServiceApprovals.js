
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { API_URL, SERVER_URL } from "../config/api";
import "./Admin.css";

const imageUrl = (image) => {
  if (!image) return "";

  if (image.startsWith("http")) {
    return image;
  }

  return `${SERVER_URL}${
    image.startsWith("/") ? "" : "/"
  }${image}`;
};

const formatPrice = (price) => {
  return `₹${Number(price || 0).toLocaleString("en-IN")}`;
};

export default function ServiceApprovals() {
  const { token } = useAuth();

  const [services, setServices] = useState([]);
  const [selectedService, setSelectedService] = useState(null);

  const [rejectionReason, setRejectionReason] = useState("");
  const [showReject, setShowReject] = useState(false);

  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState("");

  // Fetch pending services
  const fetchServices = useCallback(async () => {
    if (!token) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError("");

      const response = await fetch(`${API_URL}/services/admin/pending`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to fetch services.");
      }

      setServices(data.services || []);
    } catch (err) {
      setError(err.message || "Unable to fetch services.");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchServices();
  }, [fetchServices]);

  // Approve service
  const handleApprove = async (serviceId) => {
    try {
      setProcessing(true);
      setError("");

      const response = await fetch(
        `${API_URL}/services/admin/${serviceId}/approve`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Service approval failed.");
      }

      setServices((previous) =>
        previous.filter((service) => service._id !== serviceId)
      );

      setSelectedService(null);
    } catch (err) {
      setError(err.message || "Service approval failed.");
    } finally {
      setProcessing(false);
    }
  };

  // Reject service
  const handleReject = async () => {
    if (!rejectionReason.trim()) {
      setError("Please enter a rejection reason.");
      return;
    }

    if (!selectedService) return;

    try {
      setProcessing(true);
      setError("");

      const response = await fetch(
        `${API_URL}/services/admin/${selectedService._id}/reject`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            reason: rejectionReason.trim(),
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Service rejection failed.");
      }

      setServices((previous) =>
        previous.filter(
          (service) => service._id !== selectedService._id
        )
      );

      setSelectedService(null);
      setShowReject(false);
      setRejectionReason("");
    } catch (err) {
      setError(err.message || "Service rejection failed.");
    } finally {
      setProcessing(false);
    }
  };

  const maker = selectedService?.maker;

  return (
    <div className="admin-page">

      {/* Page heading */}
      <div className="admin-page-heading">
        <div>
          <h1>Service Approvals</h1>

          <p>
            Review and moderate services submitted by your makers.
          </p>
        </div>

        <button
          className="admin-refresh-btn"
          onClick={fetchServices}
          disabled={loading}
        >
          ↻ Refresh
        </button>
      </div>

      {/* Summary */}
      <div className="approval-summary">
        <div>
          <span>Awaiting Review</span>
          <strong>{services.length}</strong>
        </div>

        <p>
          Services will become visible to customers after approval.
        </p>
      </div>

      {/* Error message */}
      {error && (
        <div className="admin-error">
          {error}
        </div>
      )}

      {/* Service list */}
      {loading ? (
        <div className="approval-empty">
          <p>Loading service submissions...</p>
        </div>
      ) : services.length === 0 ? (
        <div className="approval-empty">
          <div className="approval-empty-icon">✓</div>

          <h3>All caught up!</h3>

          <p>No services are waiting for approval.</p>
        </div>
      ) : (
        <div className="approval-grid">

          {services.map((service) => (
            <div className="approval-card" key={service._id}>

              {/* Service image */}
              <div
                className="approval-image"
                onClick={() => setSelectedService(service)}
              >
                {service.images?.length > 0 ? (
                  <img
                    src={imageUrl(service.images[0])}
                    alt={service.title}
                  />
                ) : (
                  <div className="approval-no-image">
                    No service image
                  </div>
                )}

                <span className="approval-pending-tag">
                  Pending Review
                </span>
              </div>

              {/* Service information */}
              <div className="approval-card-body">

                <span className="approval-card-category">
                  {service.category}
                </span>

                <h3>{service.title}</h3>

                <p className="approval-card-description">
                  {service.description}
                </p>

                {/* Maker information */}
                <div className="approval-card-seller">

                  <div className="seller-avatar">
                    {service.maker?.name?.charAt(0).toUpperCase() || "M"}
                  </div>

                  <div>
                    <strong>
                      {service.maker?.name || "Unknown Maker"}
                    </strong>

                    <small>
                      {service.maker?.makerProfile?.storeName ||
                        "Business name unavailable"}
                    </small>
                  </div>

                </div>

                {/* Price and review button */}
                <div className="approval-card-footer">

                  <strong>
                    {formatPrice(service.startingPrice)}
                  </strong>

                  <button
                    className="approval-view-btn"
                    onClick={() => setSelectedService(service)}
                  >
                    Review Service
                  </button>

                </div>

                <small>
                  {service.pricingType === "negotiable"
                    ? "Negotiable pricing"
                    : "Fixed pricing"}
                  {" · "}
                  {service.estimatedDuration}
                </small>

              </div>
            </div>
          ))}

        </div>
      )}

      {/* Service details modal */}
      {selectedService && !showReject && (
        <div
          className="seller-modal-overlay"
          onClick={() => setSelectedService(null)}
        >
          <div
            className="approval-detail-modal"
            onClick={(event) => event.stopPropagation()}
          >

            {/* Modal heading */}
            <div className="seller-modal-header">
              <div>
                <h2>Service Review</h2>

                <p>
                  Review the maker's service submission.
                </p>
              </div>

              <button
                className="seller-modal-close"
                onClick={() => setSelectedService(null)}
              >
                ×
              </button>
            </div>

            <div className="approval-detail-content">

              {/* Service images */}
              <div className="approval-detail-image">

                {selectedService.images?.length > 0 ? (
                  <div>
                    {selectedService.images.map((image, index) => (
                      <img
                        key={`${image}-${index}`}
                        src={imageUrl(image)}
                        alt={`${selectedService.title} ${index + 1}`}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="approval-no-image">
                    No service images
                  </div>
                )}

              </div>

              {/* Service details */}
              <div className="approval-detail-info">

                <span className="approval-pending-tag">
                  Pending Review
                </span>

                <h2>{selectedService.title}</h2>

                <h3>
                  {formatPrice(selectedService.startingPrice)}
                </h3>

                <p>{selectedService.description}</p>

                <div className="approval-info-grid">

                  <div>
                    <label>Profession</label>
                    <strong>
                      {selectedService.category || "—"}
                    </strong>
                  </div>

                  <div>
                    <label>Pricing Type</label>
                    <strong>
                      {selectedService.pricingType === "negotiable"
                        ? "Negotiable"
                        : "Fixed"}
                    </strong>
                  </div>

                  <div>
                    <label>Completion Time</label>
                    <strong>
                      {selectedService.estimatedDuration || "—"}
                    </strong>
                  </div>

                  <div>
                    <label>Availability</label>
                    <strong>
                      {selectedService.isAvailable
                        ? "Available"
                        : "Unavailable"}
                    </strong>
                  </div>

                  <div>
                    <label>Submitted</label>
                    <strong>
                      {selectedService.createdAt
                        ? new Date(
                            selectedService.createdAt
                          ).toLocaleDateString()
                        : "—"}
                    </strong>
                  </div>

                </div>

                {/* Maker information */}
                <div className="approval-seller-information">

                  <h4>Maker Information</h4>

                  <p>
                    <strong>Name:</strong>{" "}
                    {maker?.name || "—"}
                  </p>

                  <p>
                    <strong>Business:</strong>{" "}
                    {maker?.makerProfile?.storeName || "—"}
                  </p>

                  <p>
                    <strong>Email:</strong>{" "}
                    {maker?.email || "—"}
                  </p>

                  <p>
                    <strong>Mobile:</strong>{" "}
                    {maker?.mobile || "—"}
                  </p>

                </div>

              </div>
            </div>

            {/* Approval actions */}
            <div className="approval-detail-actions">

              <button
                className="approval-reject-btn"
                disabled={processing}
                onClick={() => {
                  setError("");
                  setShowReject(true);
                }}
              >
                Reject
              </button>

              <button
                className="approval-approve-btn"
                disabled={processing}
                onClick={() => handleApprove(selectedService._id)}
              >
                {processing
                  ? "Processing..."
                  : "✓ Approve Service"}
              </button>

            </div>

          </div>
        </div>
      )}

      {/* Rejection reason modal */}
      {selectedService && showReject && (
        <div
          className="seller-modal-overlay"
          onClick={() => {
            if (!processing) {
              setShowReject(false);
              setRejectionReason("");
            }
          }}
        >
          <div
            className="reject-modal"
            onClick={(event) => event.stopPropagation()}
          >

            <h2>Reject Service</h2>

            <p>
              Please explain why "{selectedService.title}" is being rejected.
            </p>

            <label>Rejection Reason</label>

            <textarea
              rows="5"
              value={rejectionReason}
              onChange={(event) =>
                setRejectionReason(event.target.value)
              }
              placeholder="Enter the reason for rejection..."
            />

            <div className="approval-detail-actions">

              <button
                className="approval-cancel-btn"
                disabled={processing}
                onClick={() => {
                  setShowReject(false);
                  setRejectionReason("");
                  setError("");
                }}
              >
                Back
              </button>

              <button
                className="approval-reject-btn"
                disabled={processing}
                onClick={handleReject}
              >
                {processing
                  ? "Processing..."
                  : "Confirm Rejection"}
              </button>

            </div>

          </div>
        </div>
      )}

    </div>
  );
}
