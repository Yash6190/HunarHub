
import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { API_URL } from "../../config/api";
import MathCaptcha from "./MathCaptcha";
import "./Auth.css";

const initialForm = {
  name: "",
  email: "",
  password: "",
  role: "customer",
  mobile: "",
  storeName: "",
  craft: "",
  location: "",
  bio: "",
};

export default function Signup() {
  const navigate = useNavigate();
  const { login } = useAuth();

  const [formData, setFormData] = useState(initialForm);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [captchaVerified, setCaptchaVerified] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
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
        `${API_URL}/auth/register`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(formData),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Signup failed");
      }

      if (!data.user || !data.token) {
        throw new Error("Invalid registration response from server.");
      }

      login(data.user, data.token);
      navigate("/");
    } catch (err) {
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
          <span className="auth-eyebrow">
            JOIN OUR COMMUNITY
          </span>

          <h1>
            Your journey starts <i>here.</i>
          </h1>

          <p>
            Create an account and become part of HunarHub.
          </p>
        </div>

        <form onSubmit={handleSubmit}>
          {/* COMMON DETAILS */}

          <div className="auth-field">
            <label htmlFor="signup-name">Full name</label>

            <input
              id="signup-name"
              type="text"
              name="name"
              placeholder="Enter your name"
              value={formData.name}
              onChange={handleChange}
              autoComplete="name"
              required
            />
          </div>

          <div className="auth-field">
            <label htmlFor="signup-email">Email address</label>

            <input
              id="signup-email"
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
            <label htmlFor="signup-password">Password</label>

            <input
              id="signup-password"
              type="password"
              name="password"
              placeholder="Create a password"
              value={formData.password}
              onChange={handleChange}
              minLength={6}
              autoComplete="new-password"
              required
            />
          </div>

          <div className="auth-field">
            <label htmlFor="signup-role">I want to join as</label>

            <select
              id="signup-role"
              name="role"
              value={formData.role}
              onChange={handleChange}
            >
              <option value="customer">
                Customer — I want to shop
              </option>

              <option value="maker">
                Maker — I want to sell
              </option>
            </select>
          </div>

          {/* MAKER DETAILS */}

          {formData.role === "maker" && (
            <>
              <div className="auth-field">
                <label htmlFor="signup-mobile">Mobile number</label>

                <input
                  id="signup-mobile"
                  type="tel"
                  name="mobile"
                  placeholder="Enter your mobile number"
                  value={formData.mobile}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="auth-field">
                <label htmlFor="signup-store">Store / Business name</label>

                <input
                  id="signup-store"
                  type="text"
                  name="storeName"
                  placeholder="Enter your store name"
                  value={formData.storeName}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="auth-field">
                <label htmlFor="signup-craft">Your craft / profession</label>

                <select
                  id="signup-craft"
                  name="craft"
                  value={formData.craft}
                  onChange={handleChange}
                  required
                >
                  <option value="">Select your profession</option>
                  <option value="Cobbler">Cobbler</option>
                  <option value="Potter (Kumhar)">Potter (Kumhar)</option>
                  <option value="Tailor">Tailor</option>
                  <option value="Artisan">Artisan</option>
                  <option value="Small Vendor">Small Vendor</option>
                     <option value="Other">Other</option>
                </select>
              </div>

              <div className="auth-field">
                <label htmlFor="signup-location">Business location</label>

                <input
                  id="signup-location"
                  type="text"
                  name="location"
                  placeholder="Enter your city"
                  value={formData.location}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="auth-field">
                <label htmlFor="signup-bio">About your business</label>

                <textarea
                  id="signup-bio"
                  name="bio"
                  placeholder="Tell us about your work and experience..."
                  value={formData.bio}
                  onChange={handleChange}
                  rows="3"
                />
              </div>
            </>
          )}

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
            {loading ? "Creating account..." : "Create account →"}
          </button>
        </form>

        <p className="auth-switch">
          Already have an account?
          <Link to="/login"> Sign in</Link>
        </p>

        <Link to="/" className="auth-back">
          ← Back to homepage
        </Link>
      </div>
    </section>
  );
}
