
import { useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { API_URL, SERVER_URL } from "../config/api";
import "./Admin.css";

// Convert backend image paths into usable URLs
const getImageUrl = (image) => {
  if (!image) return "";

  if (
    image.startsWith("http://") ||
    image.startsWith("https://")
  ) {
    return image;
  }

  return `${SERVER_URL}${image.startsWith("/") ? "" : "/"}${image}`;
};

export default function ProductApprovals() {
  const { token } = useAuth();

  const [products, setProducts] = useState([]);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [showReject, setShowReject] = useState(false);

  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState("");

  // Fetch pending products
  const fetchProducts = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await fetch(`${API_URL}/products/admin/pending`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to fetch products.");
      }

      setProducts(data.products || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) fetchProducts();
  }, [token]);

  // Approve product
  const handleApprove = async (productId) => {
    try {
      setProcessing(true);
      setError("");

      const response = await fetch(
        `${API_URL}/products/admin/${productId}/approve`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Product approval failed.");
      }

      setProducts((previous) =>
        previous.filter((product) => product._id !== productId)
      );

      setSelectedProduct(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setProcessing(false);
    }
  };

  // Reject product
  const handleReject = async () => {
    if (!rejectionReason.trim()) {
      setError("Please enter a rejection reason.");
      return;
    }

    try {
      setProcessing(true);
      setError("");

      const response = await fetch(
        `${API_URL}/products/admin/${selectedProduct._id}/reject`,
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
        throw new Error(data.message || "Product rejection failed.");
      }

      setProducts((previous) =>
        previous.filter(
          (product) => product._id !== selectedProduct._id
        )
      );

      setSelectedProduct(null);
      setShowReject(false);
      setRejectionReason("");
    } catch (err) {
      setError(err.message);
    } finally {
      setProcessing(false);
    }
  };

  const seller = selectedProduct?.maker;

  return (
    <div className="admin-page">

      {/* Page heading */}
      <div className="admin-page-heading">
        <div>
          <h1>Product Approvals</h1>
          <p>
            Review and moderate products submitted by your sellers.
          </p>
        </div>

        <button
          className="admin-refresh-btn"
          onClick={fetchProducts}
          disabled={loading}
        >
          ↻ Refresh
        </button>
      </div>

      {/* Summary */}
      <div className="approval-summary">
        <div>
          <span>Awaiting Review</span>
          <strong>{products.length}</strong>
        </div>

        <p>
          Products will appear in the public marketplace after approval.
        </p>
      </div>

      {error && (
        <div className="admin-error">
          {error}
        </div>
      )}

      {/* Product list */}
      {loading ? (
        <div className="approval-empty">
          <p>Loading product submissions...</p>
        </div>
      ) : products.length === 0 ? (
        <div className="approval-empty">
          <div className="approval-empty-icon">✓</div>
          <h3>All caught up!</h3>
          <p>No products are waiting for approval.</p>
        </div>
      ) : (
        <div className="approval-grid">
          {products.map((product) => (
            <div className="approval-card" key={product._id}>

              <div
                className="approval-image"
                onClick={() => setSelectedProduct(product)}
              >
                {product.image ? (
                  <img
                    src={getImageUrl(product.image)}
                    alt={product.name}
                  />
                ) : (
                  <div className="approval-no-image">
                    No product image
                  </div>
                )}

                <span className="approval-pending-tag">
                  Pending Review
                </span>
              </div>

              <div className="approval-card-body">
                <span className="approval-card-category">
                  {product.profession}
                </span>

                <h3>{product.name}</h3>

                <p className="approval-card-description">
                  {product.description}
                </p>

                <div className="approval-card-seller">
                  <div className="seller-avatar">
                    {product.maker?.name?.charAt(0).toUpperCase() || "S"}
                  </div>

                  <div>
                    <strong>
                      {product.maker?.name || "Unknown Seller"}
                    </strong>

                    <small>
                      {product.maker?.makerProfile?.storeName ||
                        "Business name unavailable"}
                    </small>
                  </div>
                </div>

                <div className="approval-card-footer">
                  <strong>
                    ₹{Number(product.price).toLocaleString("en-IN")}
                  </strong>

                  <button
                    className="approval-view-btn"
                    onClick={() => setSelectedProduct(product)}
                  >
                    Review Product
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Product details */}
      {selectedProduct && !showReject && (
        <div
          className="seller-modal-overlay"
          onClick={() => setSelectedProduct(null)}
        >
          <div
            className="approval-detail-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="seller-modal-header">
              <div>
                <h2>Product Review</h2>
                <p>Review the seller's product submission.</p>
              </div>

              <button
                className="seller-modal-close"
                onClick={() => setSelectedProduct(null)}
              >
                ×
              </button>
            </div>

            <div className="approval-detail-content">

              <div className="approval-detail-image">
                {selectedProduct.image ? (
                  <img
                    src={getImageUrl(selectedProduct.image)}
                    alt={selectedProduct.name}
                  />
                ) : (
                  <div className="approval-no-image">
                    No product image
                  </div>
                )}
              </div>

              <div className="approval-detail-info">
                <span className="approval-pending-tag">
                  Pending Review
                </span>

                <h2>{selectedProduct.name}</h2>

                <h3>
                  ₹{Number(selectedProduct.price).toLocaleString("en-IN")}
                </h3>

                <p>{selectedProduct.description}</p>

                <div className="approval-info-grid">
                  <div>
                    <label>Profession</label>
                    <strong>{selectedProduct.profession || "—"}</strong>
                  </div>

                  <div>
                    <label>Skill</label>
                    <strong>{selectedProduct.skill || "—"}</strong>
                  </div>

                  <div>
                    <label>Location</label>
                    <strong>{selectedProduct.location || "—"}</strong>
                  </div>

                  <div>
                    <label>Submitted</label>
                    <strong>
                      {selectedProduct.createdAt
                        ? new Date(
                            selectedProduct.createdAt
                          ).toLocaleDateString()
                        : "—"}
                    </strong>
                  </div>
                </div>

                <div className="approval-seller-information">
                  <h4>Seller Information</h4>

                  <p>
                    <strong>Name:</strong> {seller?.name || "—"}
                  </p>

                  <p>
                    <strong>Business:</strong>{" "}
                    {seller?.makerProfile?.storeName || "—"}
                  </p>

                  <p>
                    <strong>Email:</strong> {seller?.email || "—"}
                  </p>

                  <p>
                    <strong>Mobile:</strong> {seller?.mobile || "—"}
                  </p>
                </div>
              </div>
            </div>

            <div className="approval-detail-actions">
              <button
                className="approval-reject-btn"
                disabled={processing}
                onClick={() => setShowReject(true)}
              >
                Reject
              </button>

              <button
                className="approval-approve-btn"
                disabled={processing}
                onClick={() => handleApprove(selectedProduct._id)}
              >
                {processing ? "Processing..." : "✓ Approve Product"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Rejection reason */}
      {selectedProduct && showReject && (
        <div className="seller-modal-overlay">
          <div className="reject-modal">
            <h2>Reject Product</h2>

            <p>
              Please explain why "{selectedProduct.name}" is being rejected.
            </p>

            <label>Rejection Reason</label>

            <textarea
              rows="5"
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="Enter the reason for rejection..."
            />

            <div className="approval-detail-actions">
              <button
                className="approval-cancel-btn"
                disabled={processing}
                onClick={() => {
                  setShowReject(false);
                  setRejectionReason("");
                }}
              >
                Back
              </button>

              <button
                className="approval-reject-btn"
                disabled={processing}
                onClick={handleReject}
              >
                {processing ? "Processing..." : "Confirm Rejection"}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
