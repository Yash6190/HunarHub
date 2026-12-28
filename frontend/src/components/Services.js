
import React, {
  useMemo,
  useState,
  useEffect,
  useCallback,
} from "react";
import { useNavigate } from "react-router-dom";
import { API_URL, SERVER_URL } from "../config/api";
import "./css/Services.css";

function getImageUrl(image) {
  if (!image) return "";

  if (image.startsWith("http://") || image.startsWith("https://")) {
    return image;
  }

  return `${SERVER_URL}${image.startsWith("/") ? "" : "/"}${image}`;
}

export default function Services() {
  const navigate = useNavigate();

  const [services, setServices] = useState([]);
  const [categories, setCategories] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");

  const [maxPrice, setMaxPrice] = useState(25000);

  // Pagination
  const [pageSize, setPageSize] = useState(6);
  const [currentPage, setCurrentPage] = useState(1);

  // Fetch approved and available services
  const fetchServices = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await fetch(`${API_URL}/services`);

      if (!response.ok) {
        throw new Error("Unable to load services.");
      }

      const data = await response.json();

      const fetchedServices = Array.isArray(data)
        ? data
        : data.services || [];

      setServices(fetchedServices);
    } catch (err) {
      console.error("Services fetch error:", err);
      setError(err.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }, []);

  // Fetch active categories from Admin Category Management
  const fetchCategories = useCallback(async () => {
    try {
      const response = await fetch(`${API_URL}/categories/active`);

      if (!response.ok) {
        throw new Error("Unable to load categories.");
      }

      const data = await response.json();

      setCategories(
        Array.isArray(data)
          ? data
          : data.categories || []
      );
    } catch (err) {
      console.error("Categories fetch error:", err);
    }
  }, []);

  useEffect(() => {
    fetchServices();
    fetchCategories();
  }, [fetchServices, fetchCategories]);

  // Calculate maximum price from available services
  const priceLimit = useMemo(() => {
    const highestPrice = services.reduce(
      (highest, service) =>
        Math.max(highest, Number(service.startingPrice) || 0),
      0
    );

    return Math.max(
      25000,
      Math.ceil(highestPrice / 1000) * 1000
    );
  }, [services]);

  // Update price filter when services are loaded
  useEffect(() => {
    setMaxPrice(priceLimit);
  }, [priceLimit]);

  // Search and filters
  const filteredServices = useMemo(() => {
    return services.filter((service) => {
      const makerName = service.maker?.name || "";

      const businessName =
        service.maker?.makerProfile?.storeName || "";

      const matchesSearch = [
        service.title,
        makerName,
        businessName,
        service.category,
        service.skill,
        service.description,
      ].some((value) =>
        String(value || "")
          .toLowerCase()
          .includes(search.toLowerCase().trim())
      );

      const matchesCategory =
        selectedCategory === "All" ||
        service.category === selectedCategory;

      const matchesPrice =
        Number(service.startingPrice) <= maxPrice;

      return (
        matchesSearch &&
        matchesCategory &&
        matchesPrice &&
        service.status === "approved" &&
        service.isAvailable === true
      );
    });
  }, [services, search, selectedCategory, maxPrice]);

  // Reset pagination when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [search, selectedCategory, maxPrice, pageSize]);

  // Pagination calculations
  const totalPages = Math.ceil(
    filteredServices.length / pageSize
  );

  const startIndex = (currentPage - 1) * pageSize;

  const endIndex = Math.min(
    startIndex + pageSize,
    filteredServices.length
  );

  const paginatedServices = useMemo(() => {
    return filteredServices.slice(
      startIndex,
      startIndex + pageSize
    );
  }, [filteredServices, startIndex, pageSize]);

  const goToPage = (page) => {
    setCurrentPage(
      Math.max(1, Math.min(page, totalPages))
    );
  };

  // Clear filters
  const clearFilters = () => {
    setSearch("");
    setSelectedCategory("All");
    setMaxPrice(priceLimit);
    setCurrentPage(1);
  };

  // Generate compact page numbers
  const getPageNumbers = () => {
    const pages = [];
    const maxVisiblePages = 5;

    let start = Math.max(1, currentPage - 2);

    let end = Math.min(
      totalPages,
      start + maxVisiblePages - 1
    );

    if (end - start < maxVisiblePages - 1) {
      start = Math.max(
        1,
        end - maxVisiblePages + 1
      );
    }

    for (let page = start; page <= end; page++) {
      pages.push(page);
    }

    return pages;
  };

  return (
    <section className="services-page container-fluid">

      {/* PAGE HEADER */}
      <div className="services-header">
        <div>
          <span className="services-eyebrow">
            DISCOVER LOCAL TALENT
          </span>

          <h1>Explore our services.</h1>

          <p>
            Find skilled local professionals and discover
            services crafted with experience, creativity
            and care.
          </p>
        </div>
      </div>

      <div className="row g-4">

        {/* FILTER SIDEBAR */}
        <aside className="col-12 col-lg-3">
          <div className="services-filter">

            <div className="services-filter-heading">
              <h3>Filters</h3>

              <button onClick={clearFilters}>
                Clear all
              </button>
            </div>

            {/* DYNAMIC CATEGORY FILTER */}
            <div className="services-filter-group">
              <label>Category</label>

              <div className="services-category-options">

                <button
                  className={
                    selectedCategory === "All"
                      ? "services-category-option active"
                      : "services-category-option"
                  }
                  onClick={() => setSelectedCategory("All")}
                >
                  All
                </button>

                {categories.map((category) => (
                  <button
                    key={category._id || category.name}
                    className={
                      selectedCategory === category.name
                        ? "services-category-option active"
                        : "services-category-option"
                    }
                    onClick={() =>
                      setSelectedCategory(category.name)
                    }
                  >
                    {category.name}
                  </button>
                ))}

              </div>
            </div>

            {/* PRICE FILTER */}
            <div className="services-filter-group">

              <div className="services-price-label">
                <label htmlFor="services-price">
                  Maximum starting price
                </label>

                <span>
                  ₹{maxPrice.toLocaleString("en-IN")}
                </span>
              </div>

              <input
                id="services-price"
                type="range"
                className="form-range services-range"
                min="0"
                max={priceLimit}
                step="100"
                value={Math.min(maxPrice, priceLimit)}
                onChange={(e) =>
                  setMaxPrice(Number(e.target.value))
                }
              />

              <div className="services-price-range-labels">
                <span>₹0</span>

                <span>
                  ₹{priceLimit.toLocaleString("en-IN")}+
                </span>
              </div>

            </div>

            <button
              className="services-clear-button"
              onClick={clearFilters}
            >
              Reset filters
            </button>

          </div>
        </aside>

        {/* SERVICES CONTENT */}
        <div className="col-12 col-lg-9">

          {/* SEARCH */}
          <div className="services-search-area">
            <div className="services-search">
              <span>⌕</span>

              <input
                type="search"
                placeholder="Search services, makers or skills..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          {/* RESULTS HEADER */}
          <div className="services-results-header">

            <div>
              <h2>Discover skilled professionals</h2>

              <p>
                {loading
                  ? "Loading available services..."
                  : `${filteredServices.length} services to explore`}
              </p>
            </div>

            {!loading &&
              !error &&
              filteredServices.length > 0 && (
                <div className="services-page-size">

                  <label htmlFor="services-per-page">
                    Show
                  </label>

                  <select
                    id="services-per-page"
                    value={pageSize}
                    onChange={(e) =>
                      setPageSize(Number(e.target.value))
                    }
                  >
                    <option value={6}>6</option>
                    <option value={10}>10</option>
                    <option value={25}>25</option>
                    <option value={50}>50</option>
                  </select>

                  <span>per page</span>

                </div>
              )}

          </div>

          {/* LOADING */}
          {loading && (
            <div className="services-empty">
              <h3>Loading services...</h3>

              <p>
                Please wait while we fetch available services.
              </p>
            </div>
          )}

          {/* ERROR */}
          {!loading && error && (
            <div className="services-empty">
              <h3>Unable to load services</h3>

              <p>{error}</p>

              <button onClick={fetchServices}>
                Try again
              </button>
            </div>
          )}

          {/* SERVICE GRID */}
          {!loading && !error && (
            <>
              <div className="row g-4">

                {paginatedServices.length > 0 ? (
                  paginatedServices.map((service) => (
                    <div
                      className="col-12 col-md-6 col-xl-4"
                      key={service._id}
                    >
                      <article className="service-maker-card">

                        {/* SERVICE IMAGE */}
                        <div className="service-maker-image-wrapper">

                          {service.images?.length > 0 ? (
                            <img
                              src={getImageUrl(service.images[0])}
                              alt={service.title}
                              className="service-maker-image"
                              onError={(e) => {
                                e.currentTarget.style.display = "none";
                              }}
                            />
                          ) : (
                            <div className="service-maker-image-placeholder">
                              No image available
                            </div>
                          )}

                          <span className="service-maker-category">
                            {service.category}
                          </span>

                        </div>

                        {/* SERVICE DETAILS */}
                        <div className="service-maker-details">

                          <div className="service-maker-pricing">
                            <span>
                              {service.pricingType === "negotiable"
                                ? "Negotiable"
                                : "Fixed price"}
                            </span>

                            <span className="service-available-tag">
                              Available
                            </span>
                          </div>

                          <h3 className="service-card-title">
                            {service.title}
                          </h3>

                          {service.skill && (
                            <p className="service-card-seller">
                              Skill: <strong>{service.skill}</strong>
                            </p>
                          )}

                          <p className="service-card-seller">
                            By{" "}
                            <strong>
                              {service.maker?.makerProfile?.storeName ||
                                service.maker?.name ||
                                "Local Maker"}
                            </strong>
                          </p>

                          <p className="service-card-description">
                            {service.description}
                          </p>

                          <div className="service-maker-meta">

                            <span>
                              ◷ {service.estimatedDuration}
                            </span>

                            <strong>
                              ₹
                              {Number(
                                service.startingPrice
                              ).toLocaleString("en-IN")}
                            </strong>

                          </div>

                          <button
                            className="service-maker-view-button"
                            onClick={() =>
                              navigate(`/services/${service._id}`)
                            }
                          >
                            View service <span>↗</span>
                          </button>

                        </div>

                      </article>
                    </div>
                  ))
                ) : (
                  <div className="col-12">
                    <div className="services-empty">

                      <h3>No services found</h3>

                      <p>
                        Try changing your search or adjusting
                        the filters.
                      </p>

                      <button onClick={clearFilters}>
                        Clear filters
                      </button>

                    </div>
                  </div>
                )}

              </div>

              {/* PAGINATION */}
              {filteredServices.length > 0 &&
                totalPages > 1 && (
                  <div className="services-pagination">

                    <div className="services-pagination-info">
                      Showing <strong>{startIndex + 1}</strong>–
                      <strong>{endIndex}</strong> of{" "}
                      <strong>{filteredServices.length}</strong>{" "}
                      services
                    </div>

                    <div className="services-pagination-controls">

                      <button
                        className="services-pagination-arrow"
                        onClick={() =>
                          goToPage(currentPage - 1)
                        }
                        disabled={currentPage === 1}
                        aria-label="Previous page"
                      >
                        ←
                      </button>

                      {getPageNumbers().map((page) => (
                        <button
                          key={page}
                          className={`services-pagination-number ${
                            currentPage === page ? "active" : ""
                          }`}
                          onClick={() => goToPage(page)}
                          aria-current={
                            currentPage === page
                              ? "page"
                              : undefined
                          }
                        >
                          {page}
                        </button>
                      ))}

                      <button
                        className="services-pagination-arrow"
                        onClick={() =>
                          goToPage(currentPage + 1)
                        }
                        disabled={currentPage === totalPages}
                        aria-label="Next page"
                      >
                        →
                      </button>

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
