
import React from "react";
import { useNavigate } from "react-router-dom";
import { useCart } from "../context/CartContext";
import { SERVER_URL } from "../config/api";
import "./css/Cart.css";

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

export default function Cart() {
  const navigate = useNavigate();

  const {
    cartItems,
    cartCount,
    cartSubtotal,
    updateQuantity,
    removeFromCart,
    clearCart,
  } = useCart();

  const handleCheckout = () => {
    navigate("/checkout");
  };

  if (cartItems.length === 0) {
    return (
      <section className="cart-page">
        <div className="cart-header">
          <span className="cart-eyebrow">YOUR SHOPPING BAG</span>
          <h1>Your <i>cart.</i></h1>
          <p>Your favourite handmade finds will appear here.</p>
        </div>

        <div className="cart-empty">
          <div className="cart-empty-icon">🛒</div>
          <h2>Your cart is waiting.</h2>
          <p>
            Looks like you haven't added anything yet.
            Discover something special from our local makers.
          </p>

          <button
            className="cart-primary-button"
            onClick={() => navigate("/shop")}
          >
            Explore the shop <span>→</span>
          </button>
        </div>
      </section>
    );
  }

  const hasInvalidStock = cartItems.some(
    (item) =>
      Number(item.stock) <= 0 ||
      Number(item.quantity) > Number(item.stock)
  );

  return (
    <section className="cart-page">
      <div className="cart-header">
        <span className="cart-eyebrow">YOUR SHOPPING BAG</span>
        <h1>Your <i>cart.</i></h1>
        <p>
          Review your handmade finds before placing your order.
        </p>
      </div>

      <div className="cart-layout">
        <div className="cart-items-section">
          <div className="cart-section-heading">
            <div>
              <h2>Shopping bag</h2>
              <p>
                {cartCount} {cartCount === 1 ? "item" : "items"} in your cart
              </p>
            </div>

            <button
              className="cart-clear-button"
              onClick={clearCart}
            >
              Clear cart
            </button>
          </div>

          <div className="cart-items-list">
            {cartItems.map((item) => {
              const itemTotal = item.price * item.quantity;
              const stock = Number(item.stock) || 0;

              const makerName =
                item.maker?.makerProfile?.storeName ||
                item.maker?.name ||
                "Local Maker";

              const isOutOfStock = stock <= 0;
              const reachedLimit = item.quantity >= stock;

              return (
                <article
                  className="cart-item"
                  key={item.productId}
                >
                  <div className="cart-item-image">
                    {item.image ? (
                      <img
                        src={getImageUrl(item.image)}
                        alt={item.name}
                        onError={(e) => {
                          e.currentTarget.style.display = "none";
                        }}
                      />
                    ) : (
                      <div className="cart-image-placeholder">
                        No image
                      </div>
                    )}
                  </div>

                  <div className="cart-item-details">
                    <span className="cart-item-category">
                      {item.profession || "Handmade"}
                    </span>

                    <h3>{item.name}</h3>

                    <p className="cart-item-skill">
                      {item.skill}
                    </p>

                    <p className="cart-item-maker">
                      Made by {makerName}
                    </p>

                    <div className="cart-item-mobile-price">
                      {formatPrice(item.price)}
                    </div>

                    <p className="cart-stock-info">
                      {isOutOfStock
                        ? "Currently out of stock"
                        : `${stock} available`}
                    </p>

                    <div className="cart-item-actions">
                      <div className="cart-quantity-control">
                        <button
                          type="button"
                          onClick={() =>
                            updateQuantity(
                              item.productId,
                              item.quantity - 1
                            )
                          }
                          disabled={item.quantity <= 1}
                          aria-label="Decrease quantity"
                        >
                          −
                        </button>

                        <span>{item.quantity}</span>

                        <button
                          type="button"
                          onClick={() =>
                            updateQuantity(
                              item.productId,
                              item.quantity + 1
                            )
                          }
                          disabled={reachedLimit || isOutOfStock}
                          aria-label="Increase quantity"
                        >
                          +
                        </button>
                      </div>

                      <button
                        className="cart-remove-button"
                        onClick={() => removeFromCart(item.productId)}
                      >
                        Remove
                      </button>
                    </div>

                    {reachedLimit && !isOutOfStock && (
                      <small className="cart-stock-warning">
                        You've added all available stock.
                      </small>
                    )}
                  </div>

                  <div className="cart-item-price">
                    <span>Item total</span>
                    <strong>{formatPrice(itemTotal)}</strong>
                  </div>
                </article>
              );
            })}
          </div>

          <button
            className="cart-continue-button"
            onClick={() => navigate("/shop")}
          >
            ← Continue shopping
          </button>
        </div>

        <aside className="cart-summary">
          <h2>Order summary</h2>

          <div className="cart-summary-row">
            <span>Items ({cartCount})</span>
            <strong>{formatPrice(cartSubtotal)}</strong>
          </div>

          <div className="cart-summary-row">
            <span>Delivery</span>
            <span className="cart-delivery-note">
              Calculated at checkout
            </span>
          </div>

          <div className="cart-summary-divider" />

          <div className="cart-summary-total">
            <span>Subtotal</span>
            <strong>{formatPrice(cartSubtotal)}</strong>
          </div>

          <p className="cart-summary-note">
            Delivery charges, if applicable, will be shown during checkout.
          </p>

          {hasInvalidStock && (
            <p className="cart-stock-warning">
              One or more products have invalid stock. Remove them before checkout.
            </p>
          )}

          <button
            className="cart-checkout-button"
            onClick={handleCheckout}
            disabled={hasInvalidStock}
          >
            Proceed to checkout <span>→</span>
          </button>

          <div className="cart-trust-note">
            <span>♡</span>
            <p>
              Every purchase supports independent makers and local craftsmanship.
            </p>
          </div>
        </aside>
      </div>
    </section>
  );
}
