
import React, {
  createContext,
  useContext,
  useState,
} from "react";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const savedUser = localStorage.getItem("user");
      return savedUser ? JSON.parse(savedUser) : null;
    } catch {
      localStorage.removeItem("user");
      return null;
    }
  });

  const [token, setToken] = useState(() => {
    return localStorage.getItem("token") || null;
  });

  const login = (userData, authToken) => {
    if (!userData || !authToken) {
      console.error("User data or authentication token is missing.");
      return;
    }

    // Support either a user object or a response containing { user }.
    const normalizedUser = userData.user || userData;

    localStorage.setItem("user", JSON.stringify(normalizedUser));
    localStorage.setItem("token", authToken);

    setUser(normalizedUser);
    setToken(authToken);
  };

  const logout = () => {
    localStorage.removeItem("user");
    localStorage.removeItem("token");
    localStorage.removeItem("hunarhub_cart");

    setUser(null);
    setToken(null);

    // Notify CartContext so its React state is also cleared.
    window.dispatchEvent(new Event("hunarhub:logout"));
  };

  const value = {
    user,
    token,
    isLoggedIn: Boolean(user && token),
    login,
    logout,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }

  return context;
}
