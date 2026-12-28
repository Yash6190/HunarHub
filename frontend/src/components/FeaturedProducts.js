
import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { API_URL, SERVER_URL } from "../config/api";
import "./css/FeaturedProducts.css";

const COOKIE_NAME = "hunarhub_featured_products";
const COOKIE_DAYS = 7;

// Convert backend image paths into complete URLs
function getImageUrl(image) {
  if (!image) return "";

  if (
    image.startsWith("http://") ||
    image.startsWith("https://")
  ) {
    return image;
  }

  return `${SERVER_URL}${
    image.startsWith("/") ? "" : "/"
  }${image}`;
}

// Read cookie
function getCookie(name) {
  const cookies = document.cookie.split("; ");

  const cookie = cookies.find((item) =>
    item.startsWith(`${name}=`)
  );

  if (!cookie) return null;

  try {
    return JSON.parse(
      decodeURIComponent(
        cookie.substring(name.length + 1)
      )
    );
  } catch {
    return null;
  }
}

// Save cookie for 7 days
function setCookie(name, value, days) {
  const maxAge = days * 24 * 60 * 60;

  document.cookie =
    `${name}=${encodeURIComponent(JSON.stringify(value))}; ` +
    `max-age=${maxAge}; path=/; SameSite=Lax`;
}

// Select random products
function getRandomProducts(products, count = 3) {
  const shuffled = [...products];

  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));

    [shuffled[i], shuffled[j]] = [
      shuffled[j],
      shuffled[i],
    ];
  }

  return shuffled.slice(0, count);
}

export default function FeaturedProducts() {
  const navigate = useNavigate();

  const [featuredProducts, setFeaturedProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchFeaturedProducts = async () => {
      try {
        const response = await fetch(`${API_URL}/products`);

        if (!response.ok) {
          throw new Error("Unable to load featured products.");
        }

        const data = await response.json();

        const products = Array.isArray(data)
          ? data
          : data.products || [];

        if (!Array.isArray(products)) {
          throw new Error("Invalid product data.");
        }

        // Only use approved products
        const availableProducts = products.filter(
          (product) => product.status === "approved"
        );

        if (availableProducts.length === 0) {
          setFeaturedProducts([]);
          return;
        }

        const savedIds = getCookie(COOKIE_NAME);

        let selectedProducts = [];

        // Reuse saved selection if products are still available
        if (Array.isArray(savedIds)) {
          selectedProducts = savedIds
            .map((id) =>
              availableProducts.find(
                (product) => product._id === id
              )
            )
            .filter(Boolean);
        }

        // Select new products if saved selection is incomplete
        const requiredCount = Math.min(
          3,
          availableProducts.length
        );

        if (selectedProducts.length !== requiredCount) {
          selectedProducts = getRandomProducts(
            availableProducts,
            3
          );

          setCookie(
            COOKIE_NAME,
            selectedProducts.map(
              (product) => product._id
            ),
            COOKIE_DAYS
          );
        }

        setFeaturedProducts(selectedProducts);
      } catch (err) {
        console.error("Featured products error:", err);
        setError(err.message || "Something went wrong.");
      } finally {
        setLoading(false);
      }
    };

    fetchFeaturedProducts();
  }, []);

  return (
    <section className="featured-section">

      <div className="featured-heading">
        <div>
          <span className="featured-eyebrow">
            HANDPICKED FOR YOU
          </span>

          <h2>
            A little something <em>special.</em>
          </h2>

          <p>
            Discover a few creations from the talented makers
            in our community.
          </p>
        </div>

        <button
          className="featured-explore"
          onClick={() => navigate("/shop")}
        >
          Explore the shop <span>↗</span>
        </button>
      </div>

      {loading && (
        <div className="featured-message">
          Discovering something special for you...
        </div>
      )}

      {!loading && error && (
        <div className="featured-message">
          {error}
        </div>
      )}

      {!loading &&
        !error &&
        featuredProducts.length === 0 && (
          <div className="featured-message">
            New creations will appear here soon.
          </div>
        )}

      {!loading &&
        !error &&
        featuredProducts.length > 0 && (
          <div className="featured-grid">

            {featuredProducts.map((product) => (
              <article
                className="featured-card"
                key={product._id}
              >

                {/* PRODUCT IMAGE */}
                <div className="featured-image">

                  {product.image ? (
                    <img
                      src={getImageUrl(product.image)}
                      alt={product.name}
                      onError={(e) => {
                        e.currentTarget.style.display = "none";
                        e.currentTarget.nextElementSibling.style.display =
                          "flex";
                      }}
                    />
                  ) : null}

                  <div
                    className="featured-image-placeholder"
                    style={{
                      display: product.image ? "none" : "flex",
                    }}
                  >
                    <span>HunarHub</span>
                    <small>Handmade with care</small>
                  </div>

                  <span className="featured-category">
                    {product.profession}
                  </span>

                </div>

                {/* PRODUCT DETAILS */}
                <div className="featured-card-content">

                  <span className="featured-maker">
                    {product.maker?.makerProfile?.storeName ||
                      product.maker?.name ||
                      "Local Maker"}
                  </span>

                  <h3>{product.name}</h3>

                  <p>{product.description}</p>

                  <div className="featured-card-footer">

                    <strong>
                      ₹
                      {Number(product.price).toLocaleString(
                        "en-IN"
                      )}
                    </strong>

                    <button
                      onClick={() =>
                        navigate(`/product/${product._id}`)
                      }
                    >
                      Discover <span>↗</span>
                    </button>

                  </div>

                </div>
              </article>
            ))}

          </div>
        )}

    </section>
  );
}
