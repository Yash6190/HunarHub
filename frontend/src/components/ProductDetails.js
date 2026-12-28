
import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import "./css/ProductDetails.css";
import ReviewSection from "./ReviewSection";
import { useCart } from "../context/CartContext";
import { API_URL, SERVER_URL } from "../config/api";

function getImageUrl(image) {
  if (!image) return "";

  if (image.startsWith("http://") || image.startsWith("https://")) {
    return image;
  }

  return `${SERVER_URL}${image.startsWith("/") ? "" : "/"}${image}`;
}

function formatPrice(price) {
  return `₹${Number(price || 0).toLocaleString("en-IN")}`;
}

function ProductDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { addToCart } = useCart();

  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [makerProducts, setMakerProducts] = useState([]);
  const [suggestedProducts, setSuggestedProducts] = useState([]);

  // Strict stock enforcement
  const availableStock = Math.max(0, Number(product?.stock ?? 0));
  const isOutOfStock = availableStock <= 0;

  useEffect(() => {
    const fetchProductDetails = async () => {
      try {
        setLoading(true);
        setError("");
        setProduct(null);
        setMakerProducts([]);
        setSuggestedProducts([]);
        setQuantity(1);

        const response = await fetch(
          `${API_URL}/products/${id}`
        );

        if (!response.ok) {
          throw new Error("Product not found or no longer available.");
        }

        const data = await response.json();
        const currentProduct = data.product || data;

        setProduct(currentProduct);

        // Fetch approved products for recommendations
        try {
          const productsResponse = await fetch(
            `${API_URL}/products`
          );

          if (productsResponse.ok) {
            const productsData = await productsResponse.json();

            const allProducts = Array.isArray(productsData)
              ? productsData
              : productsData.products || [];

            const currentMakerId =
              currentProduct.maker?._id || currentProduct.maker;

            const otherProducts = allProducts.filter(
              (item) => String(item._id) !== String(currentProduct._id)
            );

            const sameMaker = otherProducts.filter((item) => {
              const itemMakerId = item.maker?._id || item.maker;

              return (
                currentMakerId &&
                itemMakerId &&
                String(itemMakerId) === String(currentMakerId)
              );
            });

            setMakerProducts(sameMaker.slice(0, 3));

            const otherMakers = otherProducts.filter((item) => {
              const itemMakerId = item.maker?._id || item.maker;

              return (
                !currentMakerId ||
                !itemMakerId ||
                String(itemMakerId) !== String(currentMakerId)
              );
            });

            const similarProducts = otherMakers.filter(
              (item) => item.profession === currentProduct.profession
            );

            const remainingProducts = otherMakers.filter(
              (item) => item.profession !== currentProduct.profession
            );

            const shuffle = (items) =>
              [...items].sort(() => Math.random() - 0.5);

            const recommendations = [
              ...shuffle(similarProducts),
              ...shuffle(remainingProducts),
            ];

            setSuggestedProducts(recommendations.slice(0, 3));
          }
        } catch (recommendationError) {
          console.error(
            "Could not load recommendations:",
            recommendationError
          );
        }
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchProductDetails();
  }, [id]);

  // Keep quantity within available stock
  useEffect(() => {
    if (availableStock <= 0) {
      setQuantity(1);
      return;
    }

    setQuantity((previous) =>
      Math.min(Math.max(1, previous), availableStock)
    );
  }, [availableStock]);

  const handleQuantityChange = (value) => {
    setQuantity((previous) => {
      const nextQuantity = previous + value;

      return Math.min(
        availableStock,
        Math.max(1, nextQuantity)
      );
    });
  };

  const handleAddToCart = () => {
    if (!product || isOutOfStock || quantity > availableStock) return;

    addToCart(product, quantity);
  };

  const renderProductCards = (items) => (
    <div className="related-products-grid">
      {items.map((item) => {
        const itemStock = Math.max(0, Number(item.stock ?? 0));
        const itemOutOfStock = itemStock <= 0;

        return (
          <article className="related-product-card" key={item._id}>
            <div className="related-product-image">
              {item.image ? (
                <img
                  src={getImageUrl(item.image)}
                  alt={item.name}
                  onError={(e) => {
                    e.currentTarget.style.display = "none";
                  }}
                />
              ) : (
                <div className="related-image-placeholder">
                  No image available
                </div>
              )}

              <span className="related-product-category">
                {item.profession}
              </span>

              {itemOutOfStock && (
                <span className="related-out-of-stock">
                  Out of Stock
                </span>
              )}
            </div>

            <div className="related-product-info">
              <p className="related-product-maker">
                {item.maker?.makerProfile?.storeName ||
                  item.maker?.name ||
                  "Local Maker"}
              </p>

              <h3>{item.name}</h3>

              <p className="related-product-skill">{item.skill}</p>

              <div className="related-product-footer">
                <strong>{formatPrice(item.price)}</strong>

                <button
                  type="button"
                  onClick={() => navigate(`/product/${item._id}`)}
                >
                  View product →
                </button>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );

  if (loading) {
    return (
      <section className="product-page product-loading">
        <p>Loading product details...</p>
      </section>
    );
  }

  if (error || !product) {
    return (
      <section className="product-page product-error">
        <h2>Product not found</h2>
        <p>{error || "This product is unavailable."}</p>

        <button type="button" onClick={() => navigate("/shop")}>
          Back to shop
        </button>
      </section>
    );
  }

  const maker = product.maker || {};

  const businessName =
    maker.makerProfile?.storeName || maker.name || "Local Maker";

  const totalPrice = Number(product.price) * quantity;

  return (
    <section className="product-page">
      <button
        className="product-back-button"
        type="button"
        onClick={() => navigate("/shop")}
      >
        ← Back to shop
      </button>

      {/* PRODUCT IMAGE + INFORMATION */}
      <div className="product-detail-grid">
        <div className="product-detail-image">
          {product.image ? (
            <img
              src={getImageUrl(product.image)}
              alt={product.name}
              className="maker-image"
              onError={(e) => {
                e.currentTarget.style.display = "none";
              }}
            />
          ) : (
            <div className="maker-image-placeholder">
              No image available
            </div>
          )}

          {isOutOfStock && (
            <span className="product-stock-image-badge">
              Out of Stock
            </span>
          )}
        </div>

        <div className="product-detail-info">
          <span className="product-profession">
            {product.profession}
          </span>

          <h1>{product.name}</h1>

          <p className="product-detail-skill">{product.skill}</p>

          <h2 className="product-detail-price">
            {formatPrice(product.price)}
          </h2>

          {/* STOCK STATUS */}
          <div
            className={`product-stock-status ${
              isOutOfStock ? "stock-unavailable" : "stock-available"
            }`}
          >
            <span className="product-stock-dot" />

            {isOutOfStock
              ? "Currently out of stock"
              : availableStock <= 5
                ? `Only ${availableStock} left in stock`
                : `${availableStock} items available`}
          </div>

          <div className="product-detail-divider" />

          <div className="product-information-block">
            <h3>About this product</h3>
            <p className="product-detail-description">
              {product.description || "No description available."}
            </p>
          </div>

          <div className="product-detail-divider" />

          <div className="product-information-block">
            <h3>Made by</h3>

            <div className="product-maker-card">
              <div className="product-maker-avatar">
                {businessName.charAt(0).toUpperCase()}
              </div>

              <div>
                <strong>{businessName}</strong>
                <p>{maker.name || "Local Maker"}</p>
                <span>{product.profession}</span>
              </div>
            </div>
          </div>

          <div className="product-detail-location">
            <span>⌖</span>
            <div>
              <small>MADE WITH CARE IN</small>
              <p>{product.location || "Location not specified"}</p>
            </div>
          </div>

          {/* QUANTITY */}
          <div className="product-quantity-section">
            <label>Quantity</label>

            <div className="product-quantity-control">
              <button
                type="button"
                onClick={() => handleQuantityChange(-1)}
                disabled={isOutOfStock || quantity <= 1}
                aria-label="Decrease quantity"
              >
                −
              </button>

              <span>{isOutOfStock ? 0 : quantity}</span>

              <button
                type="button"
                onClick={() => handleQuantityChange(1)}
                disabled={isOutOfStock || quantity >= availableStock}
                aria-label="Increase quantity"
              >
                +
              </button>
            </div>
          </div>

          {/* TOTAL */}
          <div className="product-quantity-total">
            <span>
              {formatPrice(product.price)} × {isOutOfStock ? 0 : quantity}
            </span>

            <strong>
              {formatPrice(isOutOfStock ? 0 : totalPrice)}
            </strong>
          </div>

          {/* ACTIONS */}
          <div className="product-action-buttons">
            <button
              className="product-contact-button"
              type="button"
              onClick={() => {
                if (maker.mobile) {
                  window.location.href = `tel:${maker.mobile}`;
                }
              }}
              disabled={!maker.mobile}
            >
              {maker.mobile ? "Contact the maker" : "Contact unavailable"}
            </button>

            <button
              className="add-to-cart-button"
              type="button"
              onClick={handleAddToCart}
              disabled={isOutOfStock || quantity > availableStock}
            >
              {isOutOfStock ? "Out of Stock" : "Add to Cart"}
            </button>
          </div>
        </div>
      </div>

      {/* FULL-WIDTH REVIEWS SECTION */}
      <section className="product-reviews-wrap">
        <div className="product-reviews-heading">
          <span>COMMUNITY FEEDBACK</span>
          <h2>Ratings & <em>Reviews.</em></h2>
          <p>
            Hear from customers who have experienced this creation.
          </p>
        </div>

        <ReviewSection productId={product._id} />
      </section>

      {/* MORE FROM THIS MAKER */}
      {makerProducts.length > 0 && (
        <section className="related-products-section">
          <div className="related-section-heading">
            <div>
              <span>MORE FROM THE MAKER</span>
              <h2>More from {businessName}.</h2>
              <p>
                Discover more creations from this talented maker.
              </p>
            </div>
          </div>

          {renderProductCards(makerProducts)}
        </section>
      )}

      {/* YOU MAY ALSO LIKE */}
      {suggestedProducts.length > 0 && (
        <section className="related-products-section">
          <div className="related-section-heading">
            <div>
              <span>HANDPICKED FOR YOU</span>
              <h2>
                You may also <i>like.</i>
              </h2>
              <p>
                Explore more unique finds from our local marketplace.
              </p>
            </div>

            <button
              className="related-view-all"
              type="button"
              onClick={() => navigate("/shop")}
            >
              Explore shop →
            </button>
          </div>

          {renderProductCards(suggestedProducts)}
        </section>
      )}
    </section>
  );
}

export default ProductDetails;
