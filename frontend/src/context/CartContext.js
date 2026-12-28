
import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

const CartContext = createContext(null);
const CART_STORAGE_KEY = "hunarhub_cart";

function getStock(product) {
  return Math.max(0, Number(product.stock) || 0);
}

export function CartProvider({ children }) {
  const [cartItems, setCartItems] = useState(() => {
    try {
      const savedCart = localStorage.getItem(CART_STORAGE_KEY);
      const parsed = savedCart ? JSON.parse(savedCart) : [];

      if (!Array.isArray(parsed)) return [];

      // Remove items with invalid or unavailable stock.
      return parsed
        .filter(
          (item) =>
            Number(item.stock) > 0 &&
            Number(item.quantity) > 0
        )
        .map((item) => ({
          ...item,
          quantity: Math.min(
            Math.max(1, Number(item.quantity) || 1),
            Number(item.stock)
          ),
        }));
    } catch {
      localStorage.removeItem(CART_STORAGE_KEY);
      return [];
    }
  });

  useEffect(() => {
    localStorage.setItem(
      CART_STORAGE_KEY,
      JSON.stringify(cartItems)
    );
  }, [cartItems]);

  useEffect(() => {
    const handleLogout = () => {
      localStorage.removeItem(CART_STORAGE_KEY);
      setCartItems([]);
    };

    window.addEventListener("hunarhub:logout", handleLogout);

    return () => {
      window.removeEventListener("hunarhub:logout", handleLogout);
    };
  }, []);

  const addToCart = (product, quantity = 1) => {
    const productId = product._id || product.id;
    const stock = getStock(product);

    if (!productId) {
      console.error("Product ID is missing.");
      return false;
    }

    if (stock <= 0) {
      return false;
    }

    const amount = Math.max(
      1,
      Math.floor(Number(quantity) || 1)
    );

    const existingItem = cartItems.find(
      (item) => String(item.productId) === String(productId)
    );

    const existingQuantity = existingItem
      ? Number(existingItem.quantity) || 0
      : 0;

    if (existingQuantity + amount > stock) {
      return false;
    }

    setCartItems((previousItems) => {
      const existing = previousItems.find(
        (item) => String(item.productId) === String(productId)
      );

      if (existing) {
        return previousItems.map((item) =>
          String(item.productId) === String(productId)
            ? {
                ...item,
                stock,
                quantity: Math.min(
                  item.quantity + amount,
                  stock
                ),
              }
            : item
        );
      }

      return [
        ...previousItems,
        {
          productId,
          name: product.name,
          price: Number(product.price) || 0,
          image: product.image || "",
          profession: product.profession || "",
          skill: product.skill || "",
          location: product.location || "",
          maker: product.maker || null,
          stock,
          quantity: Math.min(amount, stock),
        },
      ];
    });

    return true;
  };

  const removeFromCart = (productId) => {
    setCartItems((items) =>
      items.filter(
        (item) => String(item.productId) !== String(productId)
      )
    );
  };

  const updateQuantity = (productId, quantity) => {
    const amount = Number(quantity);

    if (!Number.isInteger(amount) || amount < 1) {
      removeFromCart(productId);
      return false;
    }

    const item = cartItems.find(
      (cartItem) =>
        String(cartItem.productId) === String(productId)
    );

    if (!item || amount > Number(item.stock)) {
      return false;
    }

    setCartItems((items) =>
      items.map((cartItem) =>
        String(cartItem.productId) === String(productId)
          ? { ...cartItem, quantity: amount }
          : cartItem
      )
    );

    return true;
  };

  const clearCart = () => {
    localStorage.removeItem(CART_STORAGE_KEY);
    setCartItems([]);
  };

  const cartCount = useMemo(
    () =>
      cartItems.reduce(
        (total, item) => total + Number(item.quantity || 0),
        0
      ),
    [cartItems]
  );

  const cartSubtotal = useMemo(
    () =>
      cartItems.reduce(
        (total, item) =>
          total +
          Number(item.price || 0) *
            Number(item.quantity || 0),
        0
      ),
    [cartItems]
  );

  const value = {
    cartItems,
    cartCount,
    cartSubtotal,
    addToCart,
    removeFromCart,
    updateQuantity,
    clearCart,
  };

  return (
    <CartContext.Provider value={value}>
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);

  if (!context) {
    throw new Error("useCart must be used inside CartProvider");
  }

  return context;
}
