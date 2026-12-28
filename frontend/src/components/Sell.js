
import React, { useCallback, useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import "./css/Sell.css";
import { API_URL, SERVER_URL } from "../config/api";

const initialForm = {
  name: "",
  profession: "",
  skill: "",
  location: "",
  price: "",
  stock: "1",
  description: "",
};

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

const allowedTypes = [
  "image/jpeg",
  "image/png",
  "image/webp",
];

function formatPrice(price) {
  return `₹${Number(price || 0).toLocaleString("en-IN")}`;
}

function formatStatus(status = "") {
  return status.replaceAll("_", " ");
}

function getImageUrl(image) {
  if (!image) return "";

  if (
    image.startsWith("http://") ||
    image.startsWith("https://")
  ) {
    return image;
  }

  return `${SERVER_URL}${image.startsWith("/") ? "" : "/"}${image}`;
}

function getStock(product) {
  return Math.max(0, Number(product.stock ?? 0));
}

export default function Sell() {
  const { token } = useAuth();

  // Categories and skills
  const [categories, setCategories] = useState([]);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [categoriesError, setCategoriesError] = useState("");

  const [activeTab, setActiveTab] = useState("listing");

  // Maker products
  const [myProducts, setMyProducts] = useState([]);
  const [dashboardLoading, setDashboardLoading] = useState(false);
  const [dashboardError, setDashboardError] = useState("");

  // Product form
  const [image, setImage] = useState(null);
  const [imagePreview, setImagePreview] = useState("");
  const [imageError, setImageError] = useState("");
  const [formData, setFormData] = useState(initialForm);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Stock editing
  const [stockValues, setStockValues] = useState({});
  const [savingStockId, setSavingStockId] = useState("");
  const [stockMessage, setStockMessage] = useState("");
  const [stockError, setStockError] = useState("");

  // Submission success
  const [published, setPublished] = useState(false);
  const [publishedProduct, setPublishedProduct] = useState(null);

  // ==========================================
  // FETCH ACTIVE CATEGORIES
  // ==========================================

  useEffect(() => {
    const fetchCategories = async () => {
      try {
        setCategoriesLoading(true);
        setCategoriesError("");

        const response = await fetch(`${API_URL}/categories/active`);
        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
          throw new Error(
            data.message || "Unable to load categories."
          );
        }

        const fetchedCategories = Array.isArray(data.categories)
          ? data.categories
          : [];

        setCategories(fetchedCategories);

        setFormData((previous) => ({
          ...previous,
          profession: fetchedCategories.some(
            (category) => category.name === previous.profession
          )
            ? previous.profession
            : fetchedCategories[0]?.name || "",
          skill: "",
        }));
      } catch (err) {
        console.error("Category fetching error:", err);
        setCategoriesError(
          err.message || "Unable to load categories."
        );
      } finally {
        setCategoriesLoading(false);
      }
    };

    fetchCategories();
  }, []);

  // ==========================================
  // FETCH MAKER PRODUCTS
  // ==========================================

  const fetchMakerDashboard = useCallback(async () => {
    if (!token) return;

    try {
      setDashboardLoading(true);
      setDashboardError("");

      const response = await fetch(
        `${API_URL}/products/my/listings`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to load your products."
        );
      }

      const products = Array.isArray(data)
        ? data
        : data.products || [];

      setMyProducts(products);

      // Keep editable stock fields synchronized with the server.
      const values = {};
      products.forEach((product) => {
        values[product._id] = String(getStock(product));
      });
      setStockValues(values);
    } catch (err) {
      console.error("Maker products error:", err);
      setDashboardError(
        err.message || "Unable to load your products."
      );
    } finally {
      setDashboardLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchMakerDashboard();
  }, [fetchMakerDashboard]);

  // ==========================================
  // IMAGE PREVIEW CLEANUP
  // ==========================================

  useEffect(() => {
    return () => {
      if (imagePreview) {
        URL.revokeObjectURL(imagePreview);
      }
    };
  }, [imagePreview]);

  // ==========================================
  // SELECTED CATEGORY
  // ==========================================

  const selectedCategory = categories.find(
    (category) => category.name === formData.profession
  );

  const availableSkills = selectedCategory?.skills || [];

  // ==========================================
  // FORM HANDLERS
  // ==========================================

  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const handleCategoryChange = (e) => {
    setFormData((previous) => ({
      ...previous,
      profession: e.target.value,
      skill: "",
    }));
  };

  const handleImageChange = (e) => {
    const file = e.target.files?.[0];

    setImageError("");
    setError("");

    if (!file) return;

    if (!allowedTypes.includes(file.type)) {
      setImageError("Please upload a JPG, PNG or WEBP image.");
      e.target.value = "";
      return;
    }

    if (file.size > MAX_IMAGE_SIZE) {
      setImageError("Image size must not exceed 5 MB.");
      e.target.value = "";
      return;
    }

    setImage(file);
    setImagePreview(URL.createObjectURL(file));
  };

  const handleRemoveImage = () => {
    setImage(null);
    setImagePreview("");
    setImageError("");

    const input = document.getElementById("product-image");

    if (input) {
      input.value = "";
    }
  };

  // ==========================================
  // SUBMIT PRODUCT
  // ==========================================

  const handleSubmit = async (e) => {
    e.preventDefault();

    setError("");
    setImageError("");

    if (!token) {
      setError("Please login before submitting a listing.");
      return;
    }

    if (categoriesLoading || categories.length === 0) {
      setError("No active categories are available.");
      return;
    }

    if (!formData.name.trim()) {
      setError("Please enter a product name.");
      return;
    }

    if (!formData.profession || !selectedCategory) {
      setError("Please select a valid category.");
      return;
    }

    if (
      !formData.skill ||
      !availableSkills.includes(formData.skill)
    ) {
      setError("Please select a valid skill.");
      return;
    }

    if (!formData.location.trim()) {
      setError("Please enter your location.");
      return;
    }

    if (
      formData.price === "" ||
      !Number.isFinite(Number(formData.price)) ||
      Number(formData.price) < 0
    ) {
      setError("Please enter a valid product price.");
      return;
    }

    const stockNumber = Number(formData.stock);

    if (
      formData.stock === "" ||
      !Number.isInteger(stockNumber) ||
      stockNumber < 0
    ) {
      setError("Stock must be a whole number and cannot be negative.");
      return;
    }

    if (!image) {
      setImageError("Please upload a product image.");
      return;
    }

    if (!allowedTypes.includes(image.type)) {
      setImageError("Please upload a JPG, PNG or WEBP image.");
      return;
    }

    if (image.size > MAX_IMAGE_SIZE) {
      setImageError("Image size must not exceed 5 MB.");
      return;
    }

    try {
      setLoading(true);

      const submissionData = new FormData();

      submissionData.append("name", formData.name.trim());
      submissionData.append("profession", formData.profession);
      submissionData.append("skill", formData.skill.trim());
      submissionData.append("location", formData.location.trim());
      submissionData.append("price", Number(formData.price));
      submissionData.append("stock", stockNumber);
      submissionData.append("description", formData.description.trim());
      submissionData.append("image", image);

      const response = await fetch(`${API_URL}/products`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: submissionData,
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          data.message || "Failed to submit product."
        );
      }

      setPublishedProduct(data.product);
      setPublished(true);

      setFormData({
        ...initialForm,
        profession: categories[0]?.name || "",
      });

      setImage(null);
      setImagePreview("");

      const input = document.getElementById("product-image");

      if (input) {
        input.value = "";
      }

      await fetchMakerDashboard();
    } catch (err) {
      console.error("Product submission error:", err);
      setError(err.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  // ==========================================
  // UPDATE EXISTING PRODUCT STOCK
  // ==========================================

  const handleStockChange = (productId, value) => {
    setStockValues((previous) => ({
      ...previous,
      [productId]: value,
    }));

    setStockMessage("");
    setStockError("");
  };

  const handleSaveStock = async (product) => {
    const value = stockValues[product._id];
    const stockNumber = Number(value);

    if (
      value === "" ||
      !Number.isInteger(stockNumber) ||
      stockNumber < 0
    ) {
      setStockError("Enter a valid whole number of 0 or more.");
      setStockMessage("");
      return;
    }

    try {
      setSavingStockId(product._id);
      setStockError("");
      setStockMessage("");

      const response = await fetch(
        `${API_URL}/products/${product._id}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            stock: stockNumber,
          }),
        }
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to update stock."
        );
      }

      setStockMessage(
        `Stock updated for "${product.name}".`
      );

      await fetchMakerDashboard();
    } catch (err) {
      console.error("Stock update error:", err);
      setStockError(err.message || "Unable to update stock.");
    } finally {
      setSavingStockId("");
    }
  };

  // ==========================================
  // ADD ANOTHER LISTING
  // ==========================================

  const handleAddAnother = () => {
    setPublished(false);
    setPublishedProduct(null);

    setError("");
    setImageError("");

    setFormData({
      ...initialForm,
      profession: categories[0]?.name || "",
    });

    setImage(null);
    setImagePreview("");

    setActiveTab("listing");
  };

  // ==========================================
  // RENDER
  // ==========================================

  return (
    <section className="sell-page">
      <div className="sell-heading">
        <span className="sell-eyebrow">MAKER DASHBOARD</span>

        <h1>
          Share your <i>craft.</i>
        </h1>

        <p>
          Showcase your skills and bring your creations
          to the HunarHub community.
        </p>
      </div>

      {/* DASHBOARD TABS */}

      <div className="maker-dashboard-tabs">
        <button
          type="button"
          className={activeTab === "listing" ? "active" : ""}
          onClick={() => setActiveTab("listing")}
        >
          + Add Listing
        </button>

        <button
          type="button"
          className={activeTab === "products" ? "active" : ""}
          onClick={() => setActiveTab("products")}
        >
          My Products ({myProducts.length})
        </button>
      </div>

      {dashboardError && (
        <div className="sell-error">
          {dashboardError}
          <button
            type="button"
            onClick={fetchMakerDashboard}
          >
            Retry
          </button>
        </div>
      )}

      {/* ======================================
          TAB 1: ADD LISTING
      ====================================== */}

      {activeTab === "listing" && (
        <>
          {published ? (
            <div className="published-card">
              <div className="published-icon">✓</div>

              <span className="published-eyebrow">
                SUBMITTED SUCCESSFULLY
              </span>

              <h2>
                Your listing is under <i>review!</i>
              </h2>

              <p>
                Your product has been submitted successfully.
                Our team will review it before it appears
                in the HunarHub marketplace.
              </p>

              {publishedProduct && (
                <div className="published-details">
                  {publishedProduct.image && (
                    <img
                      src={getImageUrl(publishedProduct.image)}
                      alt={publishedProduct.name}
                    />
                  )}

                  <div>
                    <h3>{publishedProduct.name}</h3>

                    <span>{publishedProduct.profession}</span>

                    <p>{formatPrice(publishedProduct.price)}</p>

                    <small>
                      Initial stock: {getStock(publishedProduct)} units
                    </small>

                    <small>Awaiting admin approval</small>
                  </div>
                </div>
              )}

              <button
                type="button"
                className="sell-submit"
                onClick={handleAddAnother}
              >
                + Add Another Listing
              </button>

              <button
                type="button"
                className="maker-secondary-button"
                onClick={() => setActiveTab("products")}
              >
                View My Products
              </button>
            </div>
          ) : (
            <div className="sell-card">
              <h2>Add a new listing</h2>

              <p className="sell-subtitle">
                Enter the details of your product or service.
              </p>

              <form onSubmit={handleSubmit}>
                {/* PRODUCT NAME */}

                <div className="sell-field">
                  <label htmlFor="product-name">
                    Product / Service Name
                  </label>

                  <input
                    id="product-name"
                    type="text"
                    name="name"
                    placeholder="e.g. Handmade Clay Pot"
                    value={formData.name}
                    onChange={handleChange}
                    required
                  />
                </div>

                {/* PROFESSION / CATEGORY */}

                <div className="sell-field">
                  <label htmlFor="profession">
                    Profession / Category
                  </label>

                  <select
                    id="profession"
                    name="profession"
                    value={formData.profession}
                    onChange={handleCategoryChange}
                    required
                    disabled={
                      categoriesLoading ||
                      categories.length === 0
                    }
                  >
                    <option value="">
                      {categoriesLoading
                        ? "Loading categories..."
                        : "Select a category"}
                    </option>

                    {categories.map((category) => (
                      <option
                        key={category._id}
                        value={category.name}
                      >
                        {category.name}
                      </option>
                    ))}
                  </select>

                  {categoriesError && (
                    <p className="sell-error">
                      {categoriesError}
                    </p>
                  )}

                  {!categoriesLoading &&
                    !categoriesError &&
                    categories.length === 0 && (
                      <p className="sell-error">
                        No active categories available.
                        Please contact the administrator.
                      </p>
                    )}
                </div>

                {/* SKILL */}

                <div className="sell-field">
                  <label htmlFor="skill">Skill / Craft</label>

                  <select
                    id="skill"
                    name="skill"
                    value={formData.skill}
                    onChange={handleChange}
                    required
                    disabled={
                      !formData.profession ||
                      availableSkills.length === 0
                    }
                  >
                    <option value="">
                      {availableSkills.length === 0
                        ? "No skills available"
                        : "Select a skill"}
                    </option>

                    {availableSkills.map((skill, index) => (
                      <option
                        key={`${skill}-${index}`}
                        value={skill}
                      >
                        {skill}
                      </option>
                    ))}
                  </select>

                  {formData.profession &&
                    availableSkills.length === 0 && (
                      <small>
                        No skills have been added to this category yet.
                        Please contact the administrator.
                      </small>
                    )}
                </div>

                {/* LOCATION */}

                <div className="sell-field">
                  <label htmlFor="location">Location</label>

                  <input
                    id="location"
                    type="text"
                    name="location"
                    placeholder="Enter your city"
                    value={formData.location}
                    onChange={handleChange}
                    required
                  />
                </div>

                {/* PRICE */}

                <div className="sell-field">
                  <label htmlFor="price">Price (₹)</label>

                  <input
                    id="price"
                    type="number"
                    name="price"
                    placeholder="Enter price"
                    min="0"
                    step="0.01"
                    value={formData.price}
                    onChange={handleChange}
                    required
                  />
                </div>

                {/* STOCK */}

                <div className="sell-field">
                  <label htmlFor="stock">
                    Available Stock
                  </label>

                  <input
                    id="stock"
                    type="number"
                    name="stock"
                    placeholder="Enter available quantity"
                    min="0"
                    step="1"
                    value={formData.stock}
                    onChange={handleChange}
                    required
                  />

                  <small>
                    Enter the number of units currently available.
                    Set this to 0 if the product is out of stock.
                  </small>
                </div>

                {/* IMAGE UPLOAD */}

                <div className="sell-field">
                  <label htmlFor="product-image">
                    Product Image
                  </label>

                  <div className="image-upload-box">
                    <input
                      id="product-image"
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleImageChange}
                    />

                    <p>Choose an image from your device</p>

                    <small>
                      JPG, PNG or WEBP · Maximum 5 MB
                    </small>
                  </div>

                  {imageError && (
                    <p className="image-upload-error">
                      {imageError}
                    </p>
                  )}

                  {imagePreview && (
                    <div className="image-preview-container">
                      <img
                        src={imagePreview}
                        alt="Product preview"
                      />

                      <div className="image-preview-info">
                        <span>{image?.name}</span>

                        <small>
                          {image
                            ? `${(
                                image.size /
                                (1024 * 1024)
                              ).toFixed(2)} MB`
                            : ""}
                        </small>
                      </div>

                      <button
                        type="button"
                        onClick={handleRemoveImage}
                      >
                        Remove image
                      </button>
                    </div>
                  )}
                </div>

                {/* DESCRIPTION */}

                <div className="sell-field">
                  <label htmlFor="description">
                    Description
                  </label>

                  <textarea
                    id="description"
                    name="description"
                    placeholder="Tell customers about your product or service..."
                    value={formData.description}
                    onChange={handleChange}
                    rows="5"
                    required
                  />
                </div>

                {error && (
                  <p className="sell-error">{error}</p>
                )}

                <button
                  type="submit"
                  className="sell-submit"
                  disabled={loading || categoriesLoading}
                >
                  {loading
                    ? "Submitting..."
                    : "Submit for approval →"}
                </button>
              </form>
            </div>
          )}
        </>
      )}

      {/* ======================================
          TAB 2: MY PRODUCTS
      ====================================== */}

      {activeTab === "products" && (
        <div className="maker-dashboard-section">
          <div className="maker-section-heading">
            <div>
              <h2>My Products</h2>

              <p>
                Manage your listings and update their available stock.
              </p>
            </div>

            <button
              type="button"
              onClick={fetchMakerDashboard}
              disabled={dashboardLoading}
            >
              {dashboardLoading ? "Refreshing..." : "↻ Refresh"}
            </button>
          </div>

          {stockMessage && (
            <p className="sell-success">{stockMessage}</p>
          )}

          {stockError && (
            <p className="sell-error">{stockError}</p>
          )}

          {dashboardLoading ? (
            <p>Loading your products...</p>
          ) : myProducts.length === 0 ? (
            <div className="maker-empty-state">
              <h3>No products yet</h3>

              <p>
                Your submitted products will appear here.
              </p>

              <button
                type="button"
                onClick={() => setActiveTab("listing")}
              >
                Add your first listing
              </button>
            </div>
          ) : (
            <div className="maker-product-list">
              {myProducts.map((product) => {
                const stock = getStock(product);
                const currentStockValue =
                  stockValues[product._id] ?? String(stock);

                return (
                  <article
                    className="maker-product-card"
                    key={product._id}
                  >
                    {product.image ? (
                      <img
                        src={getImageUrl(product.image)}
                        alt={product.name}
                      />
                    ) : (
                      <div className="maker-product-no-image">
                        No image
                      </div>
                    )}

                    <div className="maker-product-info">
                      <h3>{product.name}</h3>

                      <p>
                        {product.profession} · {product.skill}
                      </p>

                      <strong>
                        {formatPrice(product.price)}
                      </strong>

                      {product.location && (
                        <small>{product.location}</small>
                      )}

                      <small>
                        Current stock: {stock} units
                      </small>

                      <small
                        style={{
                          color: stock > 0 ? "#32623a" : "#963c32",
                          fontWeight: 700,
                        }}
                      >
                        {stock > 0 ? "Available" : "Out of stock"}
                      </small>

                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          flexWrap: "wrap",
                          gap: "8px",
                          marginTop: "12px",
                        }}
                      >
                        <input
                          type="number"
                          min="0"
                          step="1"
                          aria-label={`Stock for ${product.name}`}
                          value={currentStockValue}
                          onChange={(e) =>
                            handleStockChange(
                              product._id,
                              e.target.value
                            )
                          }
                          style={{
                            width: "100px",
                            padding: "8px 10px",
                            border: "1px solid var(--border)",
                            borderRadius: "7px",
                            background: "#fffdf9",
                            color: "var(--dark)",
                          }}
                        />

                        <button
                          type="button"
                          onClick={() => handleSaveStock(product)}
                          disabled={savingStockId === product._id}
                          style={{
                            padding: "8px 13px",
                            border: "1px solid var(--terracotta)",
                            borderRadius: "20px",
                            background: "var(--terracotta)",
                            color: "#fff",
                            fontSize: "11px",
                            fontWeight: 600,
                            cursor: "pointer",
                          }}
                        >
                          {savingStockId === product._id
                            ? "Saving..."
                            : "Update stock"}
                        </button>
                      </div>

                      {product.status === "rejected" &&
                        product.rejectionReason && (
                          <p className="maker-rejection-reason">
                            Reason: {product.rejectionReason}
                          </p>
                        )}
                    </div>

                    <span
                      className={`maker-product-status ${
                        product.status || "pending"
                      }`}
                    >
                      {formatStatus(product.status || "pending")}
                    </span>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
