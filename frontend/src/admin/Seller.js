
import { useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { API_URL } from "../config/api";
import "./Admin.css";

export default function Seller() {
  const { token } = useAuth();

  const [sellers, setSellers] = useState([]);
  const [selectedSeller, setSelectedSeller] = useState(null);
  const [sellerProducts, setSellerProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [error, setError] = useState("");

  const fetchSellers = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await fetch(
        `${API_URL}/admin/sellers`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to fetch sellers.");
      }

      setSellers(data.sellers || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) fetchSellers();
  }, [token]);

  // Open seller details
  const openSellerDetails = async (sellerId) => {
    try {
      setDetailsLoading(true);
      setSelectedSeller(null);
      setSellerProducts([]);

      const response = await fetch(
        `${API_URL}/admin/sellers/${sellerId}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to fetch seller details.");
      }

      setSelectedSeller(data.seller);
      setSellerProducts(data.products || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setDetailsLoading(false);
    }
  };

  // Verify or unverify seller
  const toggleVerification = async (sellerId) => {
    try {
      const response = await fetch(
        `${API_URL}/admin/sellers/${sellerId}/verify`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to update verification.");
      }

      setSellers((previous) =>
        previous.map((seller) =>
          seller._id === sellerId
            ? {
                ...seller,
                makerProfile: {
                  ...seller.makerProfile,
                  isVerified: data.seller.makerProfile.isVerified,
                },
              }
            : seller
        )
      );

      if (selectedSeller?._id === sellerId) {
        setSelectedSeller(data.seller);
      }
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="admin-page">
      <div className="admin-page-heading">
        <div>
          <h1>Seller Management</h1>
          <p>Manage and monitor your registered marketplace sellers.</p>
        </div>

        <button className="admin-refresh-btn" onClick={fetchSellers}>
          ↻ Refresh
        </button>
      </div>

      <div className="admin-table-card">
        <div className="admin-table-header">
          <div>
            <h3>Registered Sellers</h3>
            <p>{sellers.length} sellers registered</p>
          </div>
        </div>

        {error && <div className="admin-error">{error}</div>}

        {loading ? (
          <p className="admin-message">Loading sellers...</p>
        ) : sellers.length === 0 ? (
          <p className="admin-message">No sellers registered yet.</p>
        ) : (
          <div className="admin-table-wrapper">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Seller</th>
                  <th>Contact</th>
                  <th>Craft / Profession</th>
                  <th>Products</th>
                  <th>Verification</th>
                  <th>Joined</th>
                  <th>Action</th>
                </tr>
              </thead>

              <tbody>
                {sellers.map((seller) => {
                  const verified =
                    seller.makerProfile?.isVerified === true;

                  return (
                    <tr
                      key={seller._id}
                      className="seller-clickable-row"
                      onClick={() => openSellerDetails(seller._id)}
                    >
                      <td>
                        <div className="seller-name">
                          <div className="seller-avatar">
                            {seller.name?.charAt(0).toUpperCase()}
                          </div>

                          <div>
                            <strong>{seller.name}</strong>
                            <small>
                              {seller.makerProfile?.storeName || "No store name"}
                            </small>
                          </div>
                        </div>
                      </td>

                      <td>
                        <div className="seller-contact">
                          <span>{seller.email}</span>
                          <small>{seller.mobile || "No mobile number"}</small>
                        </div>
                      </td>

                      <td>
                        {seller.makerProfile?.craft || "Not specified"}
                      </td>

                      <td>
                        <strong>{seller.productCount ?? 0}</strong>
                      </td>

                      <td>
                        <span
                          className={`admin-badge ${
                            verified ? "badge-approved" : "badge-pending"
                          }`}
                        >
                          {verified ? "Verified" : "Unverified"}
                        </span>
                      </td>

                      <td>
                        {seller.createdAt
                          ? new Date(seller.createdAt).toLocaleDateString()
                          : "—"}
                      </td>

                      <td>
                        <button
                          className={`admin-action-btn ${
                            verified ? "unverify-btn" : "verify-btn"
                          }`}
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleVerification(seller._id);
                          }}
                        >
                          {verified ? "Remove" : "Verify"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Seller details modal */}
      {(detailsLoading || selectedSeller) && (
        <div
          className="seller-modal-overlay"
          onClick={() => {
            if (!detailsLoading) setSelectedSeller(null);
          }}
        >
          <div
            className="seller-modal"
            onClick={(e) => e.stopPropagation()}
          >
            {detailsLoading ? (
              <div className="admin-message">
                Loading seller details...
              </div>
            ) : (
              <>
                <div className="seller-modal-header">
                  <div>
                    <h2>Seller Details</h2>
                    <p>Complete seller and business information</p>
                  </div>

                  <button
                    className="seller-modal-close"
                    onClick={() => setSelectedSeller(null)}
                  >
                    ×
                  </button>
                </div>

                <div className="seller-detail-profile">
                  <div className="seller-detail-avatar">
                    {selectedSeller.name?.charAt(0).toUpperCase()}
                  </div>

                  <div>
                    <h3>{selectedSeller.name}</h3>
                    <p>{selectedSeller.email}</p>

                    <span
                      className={`admin-badge ${
                        selectedSeller.makerProfile?.isVerified
                          ? "badge-approved"
                          : "badge-pending"
                      }`}
                    >
                      {selectedSeller.makerProfile?.isVerified
                        ? "Verified Seller"
                        : "Unverified Seller"}
                    </span>
                  </div>
                </div>

                <div className="seller-detail-section">
                  <h3>Business Information</h3>

                  <div className="seller-detail-grid">
                    <div>
                      <label>Business Name</label>
                      <strong>
                        {selectedSeller.makerProfile?.storeName || "Not provided"}
                      </strong>
                    </div>

                    <div>
                      <label>Craft / Profession</label>
                      <strong>
                        {selectedSeller.makerProfile?.craft || "Not provided"}
                      </strong>
                    </div>

                    <div>
                      <label>Mobile Number</label>
                      <strong>{selectedSeller.mobile || "Not provided"}</strong>
                    </div>

                    <div>
                      <label>Business Location</label>
                      <strong>
                        {selectedSeller.makerProfile?.location || "Not provided"}
                      </strong>
                    </div>

                    <div>
                      <label>Registration Date</label>
                      <strong>
                        {selectedSeller.createdAt
                          ? new Date(selectedSeller.createdAt).toLocaleDateString()
                          : "—"}
                      </strong>
                    </div>

                    <div>
                      <label>Total Products</label>
                      <strong>{sellerProducts.length}</strong>
                    </div>
                  </div>

                  <div className="seller-bio">
                    <label>Business Description</label>
                    <p>
                      {selectedSeller.makerProfile?.bio ||
                        "No business description provided."}
                    </p>
                  </div>
                </div>

                <div className="seller-detail-section">
                  <div className="seller-products-heading">
                    <h3>Seller Products</h3>
                    <span>{sellerProducts.length} listings</span>
                  </div>

                  {sellerProducts.length === 0 ? (
                    <p className="admin-message">
                      This seller hasn't submitted any products yet.
                    </p>
                  ) : (
                    <div className="seller-products-list">
                      {sellerProducts.map((product) => (
                        <div className="seller-product-item" key={product._id}>
                          <div>
                            <strong>{product.name}</strong>
                            <small>{product.profession}</small>
                          </div>

                          <div className="seller-product-right">
                            <strong>₹{product.price}</strong>
                            <span
                              className={`admin-badge ${
                                product.status === "approved"
                                  ? "badge-approved"
                                  : product.status === "rejected"
                                  ? "badge-rejected"
                                  : "badge-pending"
                              }`}
                            >
                              {product.status || "Unknown"}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="seller-modal-footer">
                  <button
                    className={`admin-action-btn ${
                      selectedSeller.makerProfile?.isVerified
                        ? "unverify-btn"
                        : "verify-btn"
                    }`}
                    onClick={() => toggleVerification(selectedSeller._id)}
                  >
                    {selectedSeller.makerProfile?.isVerified
                      ? "Remove Verification"
                      : "Verify Seller"}
                  </button>

                  <button
                    className="seller-done-btn"
                    onClick={() => setSelectedSeller(null)}
                  >
                    Done
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
