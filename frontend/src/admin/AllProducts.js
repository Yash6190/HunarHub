
import { useEffect, useMemo, useState } from "react";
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

// Reusable product image with fallback
function ProductImage({ image, name, className = "" }) {
  const [failed, setFailed] = useState(false);

  const imageUrl = getImageUrl(image);

  if (!imageUrl || failed) {
    return (
      <div className={`product-image-placeholder ${className}`}>
        No image
      </div>
    );
  }

  return (
    <img
      src={imageUrl}
      alt={name || "Product"}
      className={className}
      onError={() => {
        console.error("Image failed to load:", imageUrl);
        setFailed(true);
      }}
    />
  );
}

export default function AllProducts() {
  const { token } = useAuth();

  const [products, setProducts] = useState([]);
  const [selectedProduct, setSelectedProduct] = useState(null);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Delete product
  const handleDelete = async (productId) => {
    const confirmed = window.confirm(
      "Are you sure you want to permanently delete this product?"
    );

    if (!confirmed) return;

    try {
      const response = await fetch(
        `${API_URL}/products/admin/${productId}`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Product deletion failed."
        );
      }

      setProducts((previous) =>
        previous.filter(
          (product) => product._id !== productId
        )
      );

      setSelectedProduct(null);

      alert("Product deleted successfully.");
    } catch (error) {
      alert(error.message);
    }
  };

  // Fetch all products
  const fetchProducts = async () => {
    if (!token) return;

    try {
      setLoading(true);
      setError("");

      const response = await fetch(
        `${API_URL}/products/admin/all`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      console.log("ALL PRODUCTS API RESPONSE:", data);

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to fetch products."
        );
      }

      const productList = Array.isArray(data)
        ? data
        : data.products;

      if (!Array.isArray(productList)) {
        throw new Error(
          "The API did not return a products array."
        );
      }

      setProducts(productList);
    } catch (err) {
      console.error("Fetch products error:", err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) {
      fetchProducts();
    }
  }, [token]);

  // Product status
  const getStatus = (product) =>
    product.status || "pending";

  // Filter products
  const filteredProducts = useMemo(() => {
    return products.filter((product) => {
      const status = getStatus(product);

      const matchesStatus =
        statusFilter === "all" ||
        status === statusFilter;

      const searchText = search.toLowerCase();

      const matchesSearch = [
        product.name,
        product.maker?.name,
        product.maker?.makerProfile?.storeName,
        product.profession,
      ].some((value) =>
        String(value || "")
          .toLowerCase()
          .includes(searchText)
      );

      return matchesStatus && matchesSearch;
    });
  }, [products, search, statusFilter]);

  // Statistics
  const counts = {
    all: products.length,

    pending: products.filter(
      (p) => getStatus(p) === "pending"
    ).length,

    approved: products.filter(
      (p) => getStatus(p) === "approved"
    ).length,

    rejected: products.filter(
      (p) => getStatus(p) === "rejected"
    ).length,
  };

  return (
    <div className="admin-page">

      {/* PAGE HEADING */}

      <div className="admin-page-heading">
        <div>
          <h1>All Products</h1>
          <p>
            Manage and monitor every product on your marketplace.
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

      {/* STATISTICS */}

      <div className="all-products-stats">

        <div className="all-products-stat">
          <span>Total Products</span>
          <strong>{counts.all}</strong>
        </div>

        <div className="all-products-stat">
          <span>Pending</span>
          <strong>{counts.pending}</strong>
        </div>

        <div className="all-products-stat">
          <span>Approved</span>
          <strong>{counts.approved}</strong>
        </div>

        <div className="all-products-stat">
          <span>Rejected</span>
          <strong>{counts.rejected}</strong>
        </div>

      </div>

      {/* SEARCH AND FILTERS */}

      <div className="all-products-toolbar">

        <input
          type="text"
          placeholder="Search product, seller or business..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="all">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
        </select>

      </div>

      {error && (
        <div className="admin-error">
          {error}
        </div>
      )}

      {/* PRODUCTS TABLE */}

      <div className="admin-table-card">

        <div className="admin-table-header">
          <div>
            <h3>Marketplace Products</h3>
            <p>
              {filteredProducts.length} products found
            </p>
          </div>
        </div>

        {loading ? (

          <p className="admin-message">
            Loading products...
          </p>

        ) : filteredProducts.length === 0 ? (

          <div className="admin-message">
            No products match your search.
          </div>

        ) : (

          <div className="admin-table-wrapper">

            <table className="admin-table all-products-table">

              <thead>
                <tr>
                  <th>Product</th>
                  <th>Seller</th>
                  <th>Profession</th>
                  <th>Price</th>
                  <th>Status</th>
                  <th>Submitted</th>
                  <th>Action</th>
                </tr>
              </thead>

              <tbody>

                {filteredProducts.map((product) => {
                  const status = getStatus(product);

                  return (
                    <tr key={product._id}>

                      {/* PRODUCT */}

                      <td>
                        <div className="all-product-name">

                          <ProductImage
                            image={product.image}
                            name={product.name}
                            className="all-product-thumbnail"
                          />

                          <strong>
                            {product.name}
                          </strong>

                        </div>
                      </td>

                      {/* SELLER */}

                      <td>
                        <div className="all-product-seller">

                          <strong>
                            {product.maker?.name ||
                              "Unknown seller"}
                          </strong>

                          <small>
                            {product.maker?.makerProfile?.storeName ||
                              "No business name"}
                          </small>

                        </div>
                      </td>

                      {/* PROFESSION */}

                      <td>
                        {product.profession || "—"}
                      </td>

                      {/* PRICE */}

                      <td>
                        <strong>
                          ₹{Number(product.price).toLocaleString("en-IN")}
                        </strong>
                      </td>

                      {/* STATUS */}

                      <td>
                        <span
                          className={`admin-badge ${
                            status === "approved"
                              ? "badge-approved"
                              : status === "rejected"
                              ? "badge-rejected"
                              : "badge-pending"
                          }`}
                        >
                          {status.charAt(0).toUpperCase() +
                            status.slice(1)}
                        </span>
                      </td>

                      {/* DATE */}

                      <td>
                        {product.createdAt
                          ? new Date(
                              product.createdAt
                            ).toLocaleDateString()
                          : "—"}
                      </td>

                      {/* ACTIONS */}

                      <td>
                        <div className="all-product-actions">

                          <button
                            className="all-product-view-btn"
                            onClick={() =>
                              setSelectedProduct(product)
                            }
                          >
                            View Details
                          </button>

                          <button
                            className="all-product-delete-btn"
                            onClick={() =>
                              handleDelete(product._id)
                            }
                          >
                            Delete
                          </button>

                        </div>
                      </td>

                    </tr>
                  );
                })}

              </tbody>

            </table>

          </div>
        )}

      </div>

      {/* PRODUCT DETAILS MODAL */}

      {selectedProduct && (

        <div
          className="seller-modal-overlay"
          onClick={() => setSelectedProduct(null)}
        >

          <div
            className="approval-detail-modal"
            onClick={(e) => e.stopPropagation()}
          >

            {/* MODAL HEADER */}

            <div className="seller-modal-header">

              <div>
                <h2>Product Details</h2>
                <p>
                  Complete product and seller information.
                </p>
              </div>

              <button
                className="seller-modal-close"
                onClick={() => setSelectedProduct(null)}
              >
                ×
              </button>

            </div>

            {/* MODAL CONTENT */}

            <div className="approval-detail-content">

              {/* PRODUCT IMAGE */}

              <div className="approval-detail-image">

                <ProductImage
                  image={selectedProduct.image}
                  name={selectedProduct.name}
                  className="approval-product-full-image"
                />

              </div>

              {/* PRODUCT INFORMATION */}

              <div className="approval-detail-info">

                <span
                  className={`admin-badge ${
                    getStatus(selectedProduct) === "approved"
                      ? "badge-approved"
                      : getStatus(selectedProduct) === "rejected"
                      ? "badge-rejected"
                      : "badge-pending"
                  }`}
                >
                  {getStatus(selectedProduct)}
                </span>

                <h2>
                  {selectedProduct.name}
                </h2>

                <h3>
                  ₹{Number(
                    selectedProduct.price
                  ).toLocaleString("en-IN")}
                </h3>

                <p>
                  {selectedProduct.description ||
                    "No description."}
                </p>

                {/* PRODUCT DETAILS */}

                <div className="approval-info-grid">

                  <div>
                    <label>Profession</label>
                    <strong>
                      {selectedProduct.profession || "—"}
                    </strong>
                  </div>

                  <div>
                    <label>Skill</label>
                    <strong>
                      {selectedProduct.skill || "—"}
                    </strong>
                  </div>

                  <div>
                    <label>Location</label>
                    <strong>
                      {selectedProduct.location || "—"}
                    </strong>
                  </div>

                  <div>
                    <label>Rating</label>
                    <strong>
                      {selectedProduct.rating ?? 0} / 5
                    </strong>
                  </div>

                </div>

                {/* SELLER INFORMATION */}

                <div className="approval-seller-information">

                  <h4>Seller Information</h4>

                  <p>
                    <strong>Name:</strong>{" "}
                    {selectedProduct.maker?.name || "—"}
                  </p>

                  <p>
                    <strong>Business:</strong>{" "}
                    {selectedProduct.maker?.makerProfile?.storeName ||
                      "—"}
                  </p>

                  <p>
                    <strong>Email:</strong>{" "}
                    {selectedProduct.maker?.email || "—"}
                  </p>

                  <p>
                    <strong>Mobile:</strong>{" "}
                    {selectedProduct.maker?.mobile || "—"}
                  </p>

                </div>

                {/* REJECTION REASON */}

                {selectedProduct.rejectionReason && (

                  <div className="all-product-rejection">

                    <strong>
                      Rejection Reason
                    </strong>

                    <p>
                      {selectedProduct.rejectionReason}
                    </p>

                  </div>

                )}

              </div>

            </div>

            {/* MODAL FOOTER */}

            <div className="seller-modal-footer">

              <button
                className="seller-done-btn"
                onClick={() => setSelectedProduct(null)}
              >
                Close
              </button>

            </div>

          </div>

        </div>

      )}

    </div>
  );
}
