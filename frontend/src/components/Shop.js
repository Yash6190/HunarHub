
import React, {
  useMemo,
  useState,
  useEffect,
} from "react";
import { useNavigate } from "react-router-dom";
import { API_URL, SERVER_URL } from "../config/api";
import "./css/Shop.css";

const DEFAULT_PAGE_SIZE = 6;
const PAGE_SIZE_OPTIONS = [6, 10, 25, 50];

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

function Shop() {
  const navigate = useNavigate();

  // ==========================================
  // PRODUCTS AND CATEGORIES
  // ==========================================

  const [products, setProducts] = useState([]);

  const [categories, setCategories] = useState([
    "All",
  ]);

  const [loading, setLoading] = useState(true);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [error, setError] = useState("");

  // ==========================================
  // FILTERS
  // ==========================================

  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [location, setLocation] = useState("");
  const [maxPrice, setMaxPrice] = useState(25000);

  // ==========================================
  // PAGINATION
  // ==========================================

  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);

  // ==========================================
  // FETCH ACTIVE CATEGORIES
  // ==========================================

  const fetchCategories = async () => {
    try {
      setCategoriesLoading(true);

      const response = await fetch(
        `${API_URL}/categories/active`
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to load categories."
        );
      }

      const activeCategories = Array.isArray(data.categories)
        ? data.categories
            .map((category) => category.name)
            .filter(Boolean)
        : [];

      setCategories([
        "All",
        ...activeCategories.filter(
          (category) => category !== "All"
        ),
      ]);
    } catch (err) {
      console.error("Category fetching error:", err);

      // Keep the marketplace usable if categories fail to load.
      setCategories([
        "All",
        "Cobbler",
        "Potter (Kumhar)",
        "Tailor",
        "Artisan",
        "Small Vendor",
      ]);
    } finally {
      setCategoriesLoading(false);
    }
  };

  // ==========================================
  // FETCH APPROVED PRODUCTS
  // ==========================================

  const fetchProducts = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await fetch(
        `${API_URL}/products`
      );

      if (!response.ok) {
        throw new Error("Unable to load products.");
      }

      const data = await response.json();

      setProducts(
        Array.isArray(data)
          ? data
          : data.products || []
      );
    } catch (err) {
      console.error("Shop fetch error:", err);

      setError(
        err.message || "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCategories();
    fetchProducts();
  }, []);

  // ==========================================
  // SEARCH AND FILTERS
  // ==========================================

  const filteredProducts = useMemo(() => {
    const searchValue = search.trim().toLowerCase();
    const locationValue = location.trim().toLowerCase();

    return products.filter((product) => {
      const makerName = product.maker?.name || "";

      const businessName =
        product.maker?.makerProfile?.storeName || "";

      const matchesSearch = [
        product.name,
        makerName,
        businessName,
        product.skill,
        product.profession,
        product.description,
      ].some((value) =>
        String(value || "")
          .toLowerCase()
          .includes(searchValue)
      );

      const matchesCategory =
        selectedCategory === "All" ||
        product.profession === selectedCategory;

      const matchesLocation = (
        product.location || ""
      )
        .toLowerCase()
        .includes(locationValue);

      const matchesPrice =
        Number(product.price) <= maxPrice;

      return (
        matchesSearch &&
        matchesCategory &&
        matchesLocation &&
        matchesPrice
      );
    });
  }, [
    products,
    search,
    selectedCategory,
    location,
    maxPrice,
  ]);

  // ==========================================
  // RESET PAGE WHEN FILTERS CHANGE
  // ==========================================

  useEffect(() => {
    setCurrentPage(1);
  }, [
    search,
    selectedCategory,
    location,
    maxPrice,
    pageSize,
  ]);

  // ==========================================
  // CLEAR FILTERS
  // ==========================================

  const clearFilters = () => {
    setSearch("");
    setSelectedCategory("All");
    setLocation("");
    setMaxPrice(25000);
    setCurrentPage(1);
  };

  // ==========================================
  // PAGINATION CALCULATIONS
  // ==========================================

  const totalProducts = filteredProducts.length;

  const totalPages = Math.max(
    1,
    Math.ceil(totalProducts / pageSize)
  );

  const safeCurrentPage = Math.min(
    currentPage,
    totalPages
  );

  const startIndex =
    (safeCurrentPage - 1) * pageSize;

  const endIndex = Math.min(
    startIndex + pageSize,
    totalProducts
  );

  const paginatedProducts = filteredProducts.slice(
    startIndex,
    endIndex
  );

  const pageNumbers = Array.from(
    { length: totalPages },
    (_, index) => index + 1
  );

  // ==========================================
  // PAGE NAVIGATION
  // ==========================================

  const goToPage = (page) => {
    if (page < 1 || page > totalPages) return;

    setCurrentPage(page);

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  // ==========================================
  // RENDER
  // ==========================================

  return (
    <section className="shop-page container-fluid">

      {/* PAGE HEADER */}

      <div className="shop-header">
        <div>
          <span className="shop-eyebrow">
            DISCOVER LOCAL TALENT
          </span>

          <h1>Explore the shop.</h1>

          <p>
            Discover talented local makers, skilled professionals
            and unique handmade creations.
          </p>
        </div>
      </div>

      <div className="row g-4">

        {/* ======================================
            FILTER SIDEBAR
        ====================================== */}

        <aside className="col-12 col-lg-3">
          <div className="shop-filter">

            <div className="filter-heading">
              <h3>Filters</h3>

              <button
                type="button"
                onClick={clearFilters}
              >
                Clear all
              </button>
            </div>

            {/* CATEGORY */}

            <div className="filter-group">
              <label>Category</label>

              <div className="category-options">
                {categories.map((category) => (
                  <button
                    type="button"
                    key={category}
                    className={
                      selectedCategory === category
                        ? "category-option active"
                        : "category-option"
                    }
                    onClick={() =>
                      setSelectedCategory(category)
                    }
                    disabled={categoriesLoading}
                  >
                    {category}
                  </button>
                ))}
              </div>
            </div>

            {/* LOCATION */}

            <div className="filter-group">
              <label htmlFor="shop-location">
                Location
              </label>

              <input
                id="shop-location"
                type="text"
                className="shop-input"
                placeholder="Enter city..."
                value={location}
                onChange={(e) =>
                  setLocation(e.target.value)
                }
              />
            </div>

            {/* PRICE */}

            <div className="filter-group">
              <div className="price-label">
                <label htmlFor="shop-price">
                  Maximum price
                </label>

                <span>
                  ₹{maxPrice.toLocaleString("en-IN")}
                </span>
              </div>

              <input
                id="shop-price"
                type="range"
                className="form-range shop-range"
                min="0"
                max="25000"
                step="100"
                value={maxPrice}
                onChange={(e) =>
                  setMaxPrice(Number(e.target.value))
                }
              />

              <div className="price-range-labels">
                <span>₹0</span>
                <span>₹25,000+</span>
              </div>
            </div>

            <button
              type="button"
              className="clear-filter-button"
              onClick={clearFilters}
            >
              Reset filters
            </button>

          </div>
        </aside>

        {/* ======================================
            SHOP CONTENT
        ====================================== */}

        <div className="col-12 col-lg-9">

          {/* SEARCH */}

          <div className="shop-search-area">
            <div className="shop-search">
              <span>⌕</span>

              <input
                type="search"
                placeholder="Search makers, skills or crafts..."
                value={search}
                onChange={(e) =>
                  setSearch(e.target.value)
                }
              />
            </div>
          </div>

          {/* RESULTS HEADER */}

          <div className="shop-results-header">
            <div>
              <h2>Discover unique creations</h2>

              <p>
                {loading
                  ? "Loading the marketplace..."
                  : `${totalProducts} creations to explore`}
              </p>
            </div>

            {!loading && !error && totalProducts > 0 && (
              <div className="shop-page-size">
                <label htmlFor="shop-page-size">
                  Show
                </label>

                <select
                  id="shop-page-size"
                  value={pageSize}
                  onChange={(e) =>
                    setPageSize(Number(e.target.value))
                  }
                >
                  {PAGE_SIZE_OPTIONS.map((size) => (
                    <option key={size} value={size}>
                      {size}
                    </option>
                  ))}
                </select>

                <span>per page</span>
              </div>
            )}
          </div>

          {/* LOADING */}

          {loading && (
            <div className="no-makers">
              <h3>Loading marketplace...</h3>

              <p>
                Please wait while we fetch approved products.
              </p>
            </div>
          )}

          {/* ERROR */}

          {!loading && error && (
            <div className="no-makers">
              <h3>Unable to load products</h3>

              <p>{error}</p>

              <button
                type="button"
                onClick={fetchProducts}
              >
                Try again
              </button>
            </div>
          )}

          {/* ======================================
              PRODUCT GRID
          ====================================== */}

          {!loading && !error && (
            <>
              <div className="row g-4">

                {paginatedProducts.length > 0 ? (
                  paginatedProducts.map((product) => {
                    const stock = getStock(product);
                    const isAvailable = stock > 0;

                    return (
                      <div
                        className="col-12 col-md-6 col-xl-4"
                        key={product._id}
                      >
                        <article className="maker-card">

                          {/* PRODUCT IMAGE */}

                          <div className="maker-image-wrapper">

                            {product.image ? (
                              <img
                                src={getImageUrl(product.image)}
                                alt={product.name}
                                className="maker-image"
                                onError={(e) => {
                                  console.error(
                                    "Image failed to load:",
                                    e.currentTarget.src
                                  );

                                  e.currentTarget.style.display =
                                    "none";
                                }}
                              />
                            ) : (
                              <div className="maker-image-placeholder">
                                No image available
                              </div>
                            )}

                            <span className="maker-category">
                              {product.profession}
                            </span>

                            {/* STOCK STATUS */}

                            <span
                              className={`maker-stock-badge ${
                                isAvailable
                                  ? "in-stock"
                                  : "out-of-stock"
                              }`}
                            >
                              {isAvailable
                                ? `${stock} available`
                                : "Out of stock"}
                            </span>

                          </div>

                          {/* PRODUCT DETAILS */}

                          <div className="maker-details">

                            <div className="maker-rating">
                              <span>★</span>{" "}
                              {Number(
                                product.rating || 0
                              ).toFixed(1)}
                            </div>

                            <h3 className="product-card-title">
                              {product.name}
                            </h3>

                            <p className="maker-skill">
                              {product.skill}
                            </p>

                            <p className="product-seller">
                              By{" "}
                              <strong>
                                {product.maker?.makerProfile
                                  ?.storeName ||
                                  product.maker?.name ||
                                  "Local Maker"}
                              </strong>
                            </p>

                            <p className="maker-description">
                              {product.description}
                            </p>

                            {/* LOCATION AND PRICE */}

                            <div className="maker-meta">
                              <span>
                                ⌖ {product.location}
                              </span>

                              <strong>
                                ₹
                                {Number(
                                  product.price || 0
                                ).toLocaleString("en-IN")}
                              </strong>
                            </div>

                            {/* AVAILABILITY */}

                            <div className="maker-stock-info">
                              <span>
                                Availability
                              </span>

                              <strong
                                className={
                                  isAvailable
                                    ? "stock-available"
                                    : "stock-unavailable"
                                }
                              >
                                {isAvailable
                                  ? `${stock} units left`
                                  : "Currently unavailable"}
                              </strong>
                            </div>

                            {/* VIEW PRODUCT */}

                            <button
                              type="button"
                              className="maker-view-button"
                              onClick={() =>
                                navigate(
                                  `/product/${product._id}`
                                )
                              }
                            >
                              {isAvailable
                                ? "View product"
                                : "View details"}

                              <span>↗</span>
                            </button>

                          </div>
                        </article>
                      </div>
                    );
                  })
                ) : (
                  <div className="col-12">
                    <div className="no-makers">
                      <h3>No products found</h3>

                      <p>
                        Try changing your search or adjusting
                        the filters.
                      </p>

                      <button
                        type="button"
                        onClick={clearFilters}
                      >
                        Clear filters
                      </button>
                    </div>
                  </div>
                )}

              </div>

              {/* ======================================
                  PAGINATION
              ====================================== */}

              {totalProducts > 0 && totalPages > 1 && (
                <div className="shop-pagination">

                  <div className="pagination-info">
                    Showing{" "}
                    <strong>{startIndex + 1}</strong>
                    {" – "}
                    <strong>{endIndex}</strong>
                    {" of "}
                    <strong>{totalProducts}</strong>
                    {" products"}
                  </div>

                  <div className="pagination-controls">

                    <button
                      type="button"
                      className="pagination-arrow"
                      onClick={() =>
                        goToPage(safeCurrentPage - 1)
                      }
                      disabled={safeCurrentPage === 1}
                    >
                      ←
                    </button>

                    {pageNumbers.map((page) => (
                      <button
                        type="button"
                        key={page}
                        className={
                          safeCurrentPage === page
                            ? "pagination-number active"
                            : "pagination-number"
                        }
                        onClick={() => goToPage(page)}
                      >
                        {page}
                      </button>
                    ))}

                    <button
                      type="button"
                      className="pagination-arrow"
                      onClick={() =>
                        goToPage(safeCurrentPage + 1)
                      }
                      disabled={
                        safeCurrentPage === totalPages
                      }
                    >
                      →
                    </button>

                  </div>
                </div>
              )}

              {totalProducts > 0 && totalPages === 1 && (
                <div className="shop-pagination">
                  <div className="pagination-info">
                    Showing{" "}
                    <strong>{startIndex + 1}</strong>
                    {" – "}
                    <strong>{endIndex}</strong>
                    {" of "}
                    <strong>{totalProducts}</strong>
                    {" products"}
                  </div>
                </div>
              )}
            </>
          )}

        </div>
      </div>
    </section>
  );
}

export default Shop;
