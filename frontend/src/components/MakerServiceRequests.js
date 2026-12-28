
import React, { useEffect, useState, useCallback, useMemo } from "react";
import { useAuth } from "../context/AuthContext";
import { API_URL, SERVER_URL } from "../config/api";
import "../components/css/MakerServiceRequests.css";

function getImageUrl(image) {
  if (!image) return "";

  return image.startsWith("http")
    ? image
    : `${SERVER_URL}${image.startsWith("/") ? "" : "/"}${image}`;
}

function formatPrice(price) {
  return `₹${Number(price || 0).toLocaleString("en-IN")}`;
}

function getProgressLabel(status) {
  const labels = {
    awaiting_payment: "Awaiting Payment",
    ready_to_start: "Ready to Start",
    in_progress: "In Progress",
    completed: "Completed",
  };

  return labels[status] || status || "Not available";
}

// ==========================================
// PERSONALIZED EMAIL TEMPLATES
// ==========================================

function getEmailTemplate(request, order, makerName) {
  const customerName = request.customer?.name || "there";
  const serviceName = request.service?.title || "the requested service";
  const orderNumber = order?.orderNumber || "Not yet generated";
  const amount = order?.amount
    ? formatPrice(order.amount)
    : "To be discussed";

  let subject = "";
  let message = "";

  if (request.status === "rejected") {
    subject = `Update regarding your ${serviceName} request`;

    message = `Hello ${customerName},

Thank you for your interest in ${serviceName}.

After reviewing your request, I am unfortunately unable to take up this service request at this time.

Thank you for considering my services, and I appreciate your understanding.

Best regards,
${makerName}`;
  } else if (request.status === "pending") {
    subject = `Regarding your ${serviceName} service request`;

    message = `Hello ${customerName},

Thank you for contacting me regarding ${serviceName}.

I have received your service request and am currently reviewing the requirements you shared.

I will get back to you with an update shortly.

Best regards,
${makerName}`;
  } else if (!order) {
    subject = `Your ${serviceName} request has been accepted`;

    message = `Hello ${customerName},

Good news! I have accepted your request for ${serviceName}.

I would like to discuss the final details and agreed price with you before creating your service order.

Please feel free to reply to this email if you have any additional requirements.

Best regards,
${makerName}`;
  } else if (order.serviceStatus === "awaiting_payment") {
    subject = `Payment required for your ${serviceName} service order`;

    message = `Hello ${customerName},

Your service request for ${serviceName} has been accepted, and your service order has been created.

Order Number: ${orderNumber}
Final Amount: ${amount}

Please complete the payment through your HunarHub My Orders section.

I will be able to start working on your service once the payment is confirmed.

Thank you!

Best regards,
${makerName}`;
  } else if (order.serviceStatus === "ready_to_start") {
    subject = `Your ${serviceName} service is ready to begin`;

    message = `Hello ${customerName},

Thank you for completing the payment for ${serviceName}.

Your payment has been confirmed, and your service is now ready to begin.

Order Number: ${orderNumber}
Final Amount: ${amount}

I will keep you updated as the work progresses.

Thank you for choosing my services through HunarHub.

Best regards,
${makerName}`;
  } else if (order.serviceStatus === "in_progress") {
    subject = `Work has started on your ${serviceName} service`;

    message = `Hello ${customerName},

I wanted to let you know that work on your ${serviceName} service has officially started.

Order Number: ${orderNumber}

I am currently working on your requirements and will keep you informed about the progress.

Thank you for your patience and trust.

Best regards,
${makerName}`;
  } else if (order.serviceStatus === "completed") {
    subject = `Your ${serviceName} service has been completed`;

    message = `Hello ${customerName},

I am pleased to inform you that your ${serviceName} service has been completed successfully.

Order Number: ${orderNumber}
Final Amount: ${amount}

Thank you for choosing my services through HunarHub. I hope you are happy with the work.

Please check your order details for any further updates.

I would appreciate your feedback!

Best regards,
${makerName}`;
  } else {
    subject = `Update regarding your ${serviceName} service`;

    message = `Hello ${customerName},

I am contacting you with an update regarding your ${serviceName} service.

Please feel free to reply to this email if you have any questions.

Best regards,
${makerName}`;
  }

  return { subject, message };
}

function getEmailLinks(email, subject, message) {
  const encodedEmail = encodeURIComponent(email);
  const encodedSubject = encodeURIComponent(subject);
  const encodedMessage = encodeURIComponent(message);

  return {
    gmail: `https://mail.google.com/mail/?view=cm&fs=1&to=${encodedEmail}&su=${encodedSubject}&body=${encodedMessage}`,

    outlook: `https://outlook.office.com/mail/deeplink/compose?to=${encodedEmail}&subject=${encodedSubject}&body=${encodedMessage}`,

    yahoo: `https://compose.mail.yahoo.com/?to=${encodedEmail}&subject=${encodedSubject}&body=${encodedMessage}`,

    default: `mailto:${encodedEmail}?subject=${encodedSubject}&body=${encodedMessage}`,
  };
}

export default function MakerServiceRequests() {
  const { token, user } = useAuth();

  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [processingId, setProcessingId] = useState(null);
  const [amounts, setAmounts] = useState({});
  const [openMailMenu, setOpenMailMenu] = useState(null);

  // SEARCH AND PAGINATION
  const [searchTerm, setSearchTerm] = useState("");
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);

  const makerName =
    user?.name || user?.makerProfile?.storeName || "HunarHub Maker";

  // ==========================================
  // FETCH REQUESTS AND SERVICE ORDERS
  // ==========================================

  const fetchRequests = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const [requestResponse, orderResponse] = await Promise.all([
        fetch(`${API_URL}/service-requests/maker`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }),

        fetch(`${API_URL}/service-orders/maker`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }),
      ]);

      const [requestData, orderData] = await Promise.all([
        requestResponse.json(),
        orderResponse.json(),
      ]);

      if (!requestResponse.ok) {
        throw new Error(
          requestData.message || "Failed to load service requests."
        );
      }

      if (!orderResponse.ok) {
        throw new Error(
          orderData.message || "Failed to load service orders."
        );
      }

      const orders = orderData.orders || [];

      const orderMap = new Map(
        orders.map((order) => [
          String(order.serviceRequest?._id || order.serviceRequest),
          order,
        ])
      );

      const updatedRequests = (requestData.requests || []).map(
        (request) => ({
          ...request,
          serviceOrder: orderMap.get(String(request._id)) || null,
        })
      );

      setRequests(updatedRequests);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (token) {
      fetchRequests();
    } else {
      setError("Please log in to view your requests.");
      setLoading(false);
    }
  }, [token, fetchRequests]);

  // ==========================================
  // SEARCH AND PAGINATION
  // ==========================================

  const filteredRequests = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();

    if (!query) return requests;

    return requests.filter((request) => {
      const searchableFields = [
        request.customer?.name,
        request.service?.title,
        request.service?.category,
        request.requirements,
        request.status,
        request.serviceOrder?.orderNumber,
        request.serviceOrder?.serviceStatus,
        request.serviceOrder?.paymentStatus,
      ];

      return searchableFields.some((field) =>
        String(field || "").toLowerCase().includes(query)
      );
    });
  }, [requests, searchTerm]);

  const totalPages = Math.ceil(filteredRequests.length / itemsPerPage);

  const paginatedRequests = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;

    return filteredRequests.slice(
      startIndex,
      startIndex + itemsPerPage
    );
  }, [filteredRequests, currentPage, itemsPerPage]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, itemsPerPage]);

  useEffect(() => {
    if (totalPages > 0 && currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const startItem =
    filteredRequests.length === 0
      ? 0
      : (currentPage - 1) * itemsPerPage + 1;

  const endItem = Math.min(
    currentPage * itemsPerPage,
    filteredRequests.length
  );

  // ==========================================
  // ACCEPT / REJECT REQUEST
  // ==========================================

  const handleResponse = async (requestId, status) => {
    const action = status === "accepted" ? "accept" : "reject";

    const confirmed = window.confirm(
      `Are you sure you want to ${action} this request?`
    );

    if (!confirmed) return;

    try {
      setProcessingId(requestId);
      setError("");
      setSuccess("");

      const response = await fetch(
        `${API_URL}/service-requests/${requestId}/respond`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ status }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to update request.");
      }

      setRequests((previous) =>
        previous.map((request) =>
          request._id === requestId
            ? { ...request, status: data.request.status }
            : request
        )
      );

      setSuccess(`Request ${status} successfully.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setProcessingId(null);
    }
  };

  // ==========================================
  // CREATE SERVICE ORDER
  // ==========================================

  const handleCreateOrder = async (requestId) => {
    const amount = Number(amounts[requestId]);

    if (!Number.isFinite(amount) || amount < 1) {
      setError("Please enter a valid final amount of at least ₹1.");
      return;
    }

    const confirmed = window.confirm(
      `Create a service order for ${formatPrice(amount)}?`
    );

    if (!confirmed) return;

    try {
      setProcessingId(requestId);
      setError("");
      setSuccess("");

      const response = await fetch(`${API_URL}/service-orders`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          serviceRequestId: requestId,
          amount,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to create service order."
        );
      }

      setRequests((previous) =>
        previous.map((request) =>
          request._id === requestId
            ? { ...request, serviceOrder: data.order }
            : request
        )
      );

      setSuccess(
        "Service order created. Your customer can now view and pay for it in My Orders."
      );

      setAmounts((previous) => ({
        ...previous,
        [requestId]: "",
      }));
    } catch (err) {
      setError(err.message);
    } finally {
      setProcessingId(null);
    }
  };

  // ==========================================
  // UPDATE SERVICE PROGRESS
  // ==========================================

  const handleProgressUpdate = async (orderId, serviceStatus) => {
    const action =
      serviceStatus === "in_progress"
        ? "start working on"
        : "mark as completed";

    const confirmed = window.confirm(
      `Are you sure you want to ${action} this service?`
    );

    if (!confirmed) return;

    try {
      setProcessingId(orderId);
      setError("");
      setSuccess("");

      const response = await fetch(
        `${API_URL}/service-orders/${orderId}/progress`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ serviceStatus }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to update service progress."
        );
      }

      setRequests((previous) =>
        previous.map((request) =>
          request.serviceOrder?._id === orderId
            ? {
                ...request,
                serviceOrder: {
                  ...request.serviceOrder,
                  serviceStatus: data.order.serviceStatus,
                },
              }
            : request
        )
      );

      setSuccess(
        serviceStatus === "completed"
          ? "Service marked as completed successfully."
          : "Service started successfully."
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setProcessingId(null);
    }
  };

  // ==========================================
  // LOADING
  // ==========================================

  if (loading) {
    return (
      <div className="maker-requests-message">
        <div className="maker-loading-spinner" />
        Loading your service requests...
      </div>
    );
  }

  // ==========================================
  // RENDER
  // ==========================================

  return (
    <div className="maker-requests-page">
      <div className="maker-requests-header">
        <div>
          <span className="maker-requests-eyebrow">
            YOUR WORKSPACE
          </span>

          <h1>Service Requests</h1>

          <p>
            Manage customer enquiries, confirm orders and keep your work moving.
          </p>
        </div>

        <button
          className="maker-refresh-btn"
          onClick={fetchRequests}
          disabled={processingId !== null}
        >
          <span>↻</span> Refresh
        </button>
      </div>

      {error && (
        <div className="maker-requests-error" role="alert">
          {error}
        </div>
      )}

      {success && (
        <div className="maker-requests-success" role="status">
          {success}
        </div>
      )}

      {/* SEARCH AND PAGE SIZE */}

      <div className="maker-requests-toolbar">
        <div className="maker-requests-search">
          <span>⌕</span>
          <input
            type="search"
            placeholder="Search customer, service, category or order..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            aria-label="Search service requests"
          />
        </div>

        <div className="maker-requests-page-size">
          <label htmlFor="maker-request-page-size">
            Show
          </label>

          <select
            id="maker-request-page-size"
            value={itemsPerPage}
            onChange={(e) => setItemsPerPage(Number(e.target.value))}
          >
            <option value={10}>10</option>
            <option value={20}>20</option>
            <option value={50}>50</option>
          </select>

          <span>entries</span>
        </div>
      </div>

      {!error && requests.length === 0 && (
        <div className="maker-no-requests">
          <div className="maker-empty-icon">✦</div>
          <h2>No requests yet</h2>
          <p>
            Customer service requests will appear here when someone
            requests one of your services.
          </p>
        </div>
      )}

      {requests.length > 0 && filteredRequests.length === 0 && (
        <div className="maker-no-requests">
          <div className="maker-empty-icon">⌕</div>
          <h2>No matching requests</h2>
          <p>
            We couldn't find any requests matching "{searchTerm}".
            Try another search.
          </p>
        </div>
      )}

      <div className="maker-requests-list">
        {paginatedRequests.map((request) => {
          const order = request.serviceOrder;

          const isProcessing =
            processingId === request._id ||
            processingId === order?._id;

          const customerEmail = request.customer?.email;

          const emailTemplate = getEmailTemplate(
            request,
            order,
            makerName
          );

          const emailLinks = customerEmail
            ? getEmailLinks(
                customerEmail,
                emailTemplate.subject,
                emailTemplate.message
              )
            : null;

          return (
            <article className="maker-request-card" key={request._id}>
              {/* SERVICE INFORMATION */}

              <div className="maker-request-service">
                {request.service?.images?.[0] ? (
                  <img
                    src={getImageUrl(request.service.images[0])}
                    alt={request.service.title}
                  />
                ) : (
                  <div className="maker-request-no-image">
                    <span>✦</span>
                    No Image
                  </div>
                )}

                <div className="maker-request-service-info">
                  <span className="maker-service-label">
                    REQUESTED SERVICE
                  </span>

                  <h2>
                    {request.service?.title || "Service unavailable"}
                  </h2>

                  <span className="maker-request-category">
                    {request.service?.category || "Service"}
                  </span>
                </div>
              </div>

              {/* REQUEST CONTENT */}

              <div className="maker-request-content">
                <div className="maker-request-top">
                  <div>
                    <span className="maker-section-label">
                      CUSTOMER ENQUIRY
                    </span>
                    <h3>Customer Details</h3>
                  </div>

                  <span
                    className={`maker-request-status ${request.status}`}
                  >
                    {request.status}
                  </span>
                </div>

                <div className="maker-customer-panel">
                  <div className="maker-customer-avatar">
                    {(request.customer?.name || "C")
                      .trim()
                      .charAt(0)
                      .toUpperCase()}
                  </div>

                  <div className="maker-customer-info">
                    <span className="maker-detail-caption">
                      CUSTOMER NAME
                    </span>

                    <strong>
                      {request.customer?.name || "Customer"}
                    </strong>

                    <div className="contact-customer-options">
                      {emailLinks ? (
                        <>
                          <a
                            href={emailLinks.gmail}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="contact-customer-button gmail-button"
                          >
                            <span>✉</span> Gmail
                          </a>

                          <div className="contact-mail-dropdown">
                            <button
                              type="button"
                              className="contact-customer-button other-mail-button"
                              aria-expanded={openMailMenu === request._id}
                              onClick={() =>
                                setOpenMailMenu((previous) =>
                                  previous === request._id
                                    ? null
                                    : request._id
                                )
                              }
                            >
                              Other Mail Apps <span>⌄</span>
                            </button>

                            {openMailMenu === request._id && (
                              <div className="contact-mail-menu">
                                <a href={emailLinks.default}>
                                  <span>✉</span> Default Mail App
                                </a>

                                <a
                                  href={emailLinks.outlook}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                >
                                  <span>▣</span> Outlook
                                </a>

                                <a
                                  href={emailLinks.yahoo}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                >
                                  <span>✉</span> Yahoo Mail
                                </a>
                              </div>
                            )}
                          </div>
                        </>
                      ) : (
                        <span className="maker-no-email">
                          Customer email unavailable
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* CUSTOMER REQUIREMENTS */}

                <div className="maker-request-description">
                  <span className="maker-detail-caption">
                    CUSTOMER REQUIREMENTS
                  </span>
                  <p>{request.requirements}</p>
                </div>

                {/* REQUEST DETAILS */}

                <div className="maker-request-info">
                  <div>
                    <span className="maker-detail-caption">BUDGET</span>
                    <strong>
                      {request.budget !== null &&
                      request.budget !== undefined
                        ? formatPrice(request.budget)
                        : "Not specified"}
                    </strong>
                  </div>

                  <div>
                    <span className="maker-detail-caption">
                      PREFERRED DATE
                    </span>
                    <strong>
                      {request.preferredDate
                        ? new Date(
                            request.preferredDate
                          ).toLocaleDateString()
                        : "Not specified"}
                    </strong>
                  </div>

                  <div>
                    <span className="maker-detail-caption">
                      REQUEST DATE
                    </span>
                    <strong>
                      {new Date(
                        request.createdAt
                      ).toLocaleDateString()}
                    </strong>
                  </div>
                </div>

                {/* REFERENCE IMAGES */}

                {request.referenceImages?.length > 0 && (
                  <div className="maker-reference-images">
                    <span className="maker-detail-caption">
                      CUSTOMER REFERENCE IMAGES
                    </span>

                    <div className="maker-reference-list">
                      {request.referenceImages.map((image, index) => (
                        <a
                          href={getImageUrl(image)}
                          target="_blank"
                          rel="noreferrer"
                          key={index}
                        >
                          <img
                            src={getImageUrl(image)}
                            alt={`Reference ${index + 1}`}
                          />
                        </a>
                      ))}
                    </div>
                  </div>
                )}

                {/* PENDING REQUEST */}

                {request.status === "pending" && (
                  <div className="maker-request-actions">
                    <button
                      className="maker-accept-btn"
                      disabled={processingId !== null}
                      onClick={() =>
                        handleResponse(request._id, "accepted")
                      }
                    >
                      {isProcessing ? "Please wait..." : "Accept Request"}
                    </button>

                    <button
                      className="maker-reject-btn"
                      disabled={processingId !== null}
                      onClick={() =>
                        handleResponse(request._id, "rejected")
                      }
                    >
                      Reject Request
                    </button>
                  </div>
                )}

                {/* ACCEPTED REQUEST */}

                {request.status === "accepted" && (
                  <div className="maker-service-order-section">
                    {order ? (
                      <>
                        <div className="maker-service-order-created">
                          <div className="maker-order-heading">
                            <div>
                              <span className="maker-section-label">
                                ORDER OVERVIEW
                              </span>
                              <h3>Service Order</h3>
                            </div>

                            <span className="maker-order-number">
                              {order.orderNumber}
                            </span>
                          </div>

                          <div className="maker-order-details">
                            <div>
                              <span className="maker-detail-caption">
                                FINAL AMOUNT
                              </span>
                              <strong>{formatPrice(order.amount)}</strong>
                            </div>

                            <div>
                              <span className="maker-detail-caption">
                                PAYMENT STATUS
                              </span>
                              <span
                                className={`maker-order-status ${order.paymentStatus}`}
                              >
                                {order.paymentStatus}
                              </span>
                            </div>

                            <div>
                              <span className="maker-detail-caption">
                                SERVICE PROGRESS
                              </span>
                              <span
                                className={`maker-order-status ${order.serviceStatus}`}
                              >
                                {getProgressLabel(order.serviceStatus)}
                              </span>
                            </div>
                          </div>
                        </div>

                        {order.serviceStatus === "ready_to_start" && (
                          <button
                            className="maker-accept-btn maker-progress-btn"
                            disabled={processingId !== null}
                            onClick={() =>
                              handleProgressUpdate(
                                order._id,
                                "in_progress"
                              )
                            }
                          >
                            {isProcessing
                              ? "Updating..."
                              : "Start Service"}
                          </button>
                        )}

                        {order.serviceStatus === "in_progress" && (
                          <button
                            className="maker-accept-btn maker-progress-btn"
                            disabled={processingId !== null}
                            onClick={() =>
                              handleProgressUpdate(
                                order._id,
                                "completed"
                              )
                            }
                          >
                            {isProcessing
                              ? "Updating..."
                              : "Mark Service Completed"}
                          </button>
                        )}

                        {order.serviceStatus === "awaiting_payment" && (
                          <p className="maker-order-waiting">
                            Waiting for the customer to complete payment.
                            You can start the service once payment is confirmed.
                          </p>
                        )}

                        {order.serviceStatus === "completed" && (
                          <p className="maker-order-completed">
                            Service completed successfully.
                          </p>
                        )}
                      </>
                    ) : (
                      <>
                        <div className="maker-create-order-heading">
                          <span className="maker-section-label">
                            NEXT STEP
                          </span>
                          <h3>Create Service Order</h3>
                          <p>
                            Enter the final agreed amount. Your customer
                            can then view and pay for the order through
                            HunarHub.
                          </p>
                        </div>

                        <div className="maker-service-order-form">
                          <label htmlFor={`amount-${request._id}`}>
                            Final Amount (₹)
                          </label>

                          <input
                            id={`amount-${request._id}`}
                            type="number"
                            min="1"
                            step="0.01"
                            placeholder="Enter final amount"
                            value={amounts[request._id] || ""}
                            onChange={(e) =>
                              setAmounts((previous) => ({
                                ...previous,
                                [request._id]: e.target.value,
                              }))
                            }
                            disabled={processingId !== null}
                          />

                          <button
                            className="maker-accept-btn"
                            disabled={processingId !== null}
                            onClick={() =>
                              handleCreateOrder(request._id)
                            }
                          >
                            {isProcessing
                              ? "Creating Order..."
                              : "Create Service Order"}
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                )}

                {/* REJECTED REQUEST */}

                {request.status === "rejected" && (
                  <p className="maker-request-rejected">
                    This service request was rejected.
                  </p>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {/* PAGINATION */}

      {filteredRequests.length > 0 && (
        <div className="maker-requests-pagination">
          <span className="maker-pagination-info">
            Showing {startItem}–{endItem} of {filteredRequests.length} requests
          </span>

          <div className="maker-pagination-controls">
            <button
              type="button"
              className="maker-pagination-btn"
              disabled={currentPage === 1}
              onClick={() =>
                setCurrentPage((previous) => previous - 1)
              }
            >
              Previous
            </button>

            {Array.from({ length: totalPages }, (_, index) => index + 1).map(
              (page) => (
                <button
                  type="button"
                  key={page}
                  className={`maker-pagination-btn ${
                    currentPage === page ? "active" : ""
                  }`}
                  onClick={() => setCurrentPage(page)}
                  aria-current={currentPage === page ? "page" : undefined}
                >
                  {page}
                </button>
              )
            )}

            <button
              type="button"
              className="maker-pagination-btn"
              disabled={currentPage === totalPages}
              onClick={() =>
                setCurrentPage((previous) => previous + 1)
              }
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
