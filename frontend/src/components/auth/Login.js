
import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { API_URL } from "../../config/api";
import MathCaptcha from "./MathCaptcha";
import "./Auth.css";

export default function Login() {
  const navigate = useNavigate();
  const { login } = useAuth();

  const [formData, setFormData] = useState({
    email: "",
    password: "",
  });

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [captchaVerified, setCaptchaVerified] = useState(false);

  const handleChange = (e) => {
    setFormData((previous) => ({
      ...previous,
      [e.target.name]: e.target.value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!captchaVerified) {
      setError("Please solve the CAPTCHA correctly.");
      return;
    }

    setError("");
    setLoading(true);

    try {
      const response = await fetch(
        `${API_URL}/auth/login`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email: formData.email.trim().toLowerCase(),
            password: formData.password,
          }),
        }
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message || "Login failed. Please try again.");
      }

      if (!data.user || !data.token) {
        throw new Error("Invalid login response from server.");
      }

      login(data.user, data.token);

      console.log("Logged-in user:", data.user);
      console.log("Logged-in role:", data.user.role);

      switch (data.user.role) {
        case "admin":
          navigate("/admin", { replace: true });
          break;

        case "maker":
        case "customer":
        default:
          navigate("/", { replace: true });
          break;
      }
    } catch (err) {
      console.error("Login error:", err);
      setError(err.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="auth-page">
      <div className="auth-card">
        <Link to="/" className="auth-logo">
          <span>Hunar</span>
          <span>Hub</span>
        </Link>

        <div className="auth-heading">
          <span className="auth-eyebrow">WELCOME BACK</span>

          <h1>
            Good to see you <i>again.</i>
          </h1>

          <p>Sign in to continue exploring HunarHub.</p>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="auth-field">
            <label htmlFor="login-email">Email address</label>

            <input
              id="login-email"
              type="email"
              name="email"
              placeholder="Enter your email"
              value={formData.email}
              onChange={handleChange}
              autoComplete="email"
              required
            />
          </div>

          <div className="auth-field">
            <label htmlFor="login-password">Password</label>

            <input
              id="login-password"
              type="password"
              name="password"
              placeholder="Enter your password"
              value={formData.password}
              onChange={handleChange}
              autoComplete="current-password"
              required
            />
          </div>

          {/* MATH CAPTCHA */}
          <MathCaptcha onVerified={setCaptchaVerified} />

          {error && (
            <p className="auth-error" role="alert">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="auth-submit"
            disabled={loading || !captchaVerified}
          >
            {loading ? "Signing in..." : "Sign in →"}
          </button>
        </form>

        <p className="auth-switch">
          Don't have an account?
          <Link to="/signup"> Create one</Link>
        </p>

        <Link to="/" className="auth-back">
          ← Back to homepage
        </Link>
      </div>
    </section>
  );
}
