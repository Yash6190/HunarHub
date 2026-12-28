
import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import "../components/css/ServiceDetails.css";
import { API_URL, SERVER_URL } from "../config/api";

function getImageUrl(image) {
  if (!image) return "";

  return image.startsWith("http")
    ? image
    : `${SERVER_URL}${image.startsWith("/") ? "" : "/"}${image}`;
}

export default function ServiceDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { token, user } = useAuth();

  const [service, setService] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const [requirements, setRequirements] = useState("");
  const [budget, setBudget] = useState("");
  const [preferredDate, setPreferredDate] = useState("");
  const [images, setImages] = useState([]);

  useEffect(() => {
    const fetchService = async () => {
      try {
        const response = await fetch(`${API_URL}/services/${id}`);
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Unable to load service.");
        }

        setService(data.service || data);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchService();
  }, [id]);

  const handleImageChange = (e) => {
    const selectedImages = Array.from(e.target.files || []);

    if (selectedImages.length > 5) {
      setError("You can upload a maximum of 5 images.");
      e.target.value = "";
      return;
    }

    const invalidImage = selectedImages.find(
      (image) =>
        !["image/jpeg", "image/png", "image/webp"].includes(image.type) ||
        image.size > 5 * 1024 * 1024
    );

    if (invalidImage) {
      setError("Only JPG, PNG and WEBP images up to 5 MB are allowed.");
      e.target.value = "";
      return;
    }

    setError("");
    setImages(selectedImages);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!token) {
      navigate("/login");
      return;
    }

    if (user?.role !== "customer") {
      setError("Only customers can submit service requests.");
      return;
    }

    if (!requirements.trim()) {
      setError("Please describe what you need.");
      return;
    }

    if (budget !== "" && Number(budget) < 0) {
      setError("Budget cannot be negative.");
      return;
    }

    try {
      setSubmitting(true);
      setError("");

      const formData = new FormData();

      formData.append("serviceId", id);
      formData.append("requirements", requirements.trim());

      if (budget !== "") {
        formData.append("budget", budget);
      }

      if (preferredDate) {
        formData.append("preferredDate", preferredDate);
      }

      images.forEach((image) => {
        formData.append("referenceImages", image);
      });

      const response = await fetch(`${API_URL}/service-requests`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to submit request.");
      }

      alert("Your service request has been submitted successfully!");
      navigate("/my-orders");
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <div className="service-details-loading">Loading service...</div>;
  }

  if (!service) {
    return (
      <div className="service-details-error">
        {error || "Service not found."}
      </div>
    );
  }

  return (
    <div className="service-details-page">
      <button
        type="button"
        onClick={() => navigate("/services")}
        className="back-button"
      >
        ← Back to Services
      </button>

      <div className="service-details-container">
        <div className="service-information">
          {service.images?.length > 0 && (
            <img
              src={getImageUrl(service.images[0])}
              alt={service.title}
              className="service-main-image"
            />
          )}

          <h1>{service.title}</h1>

          <p className="service-category">{service.category}</p>

          <p>{service.description}</p>

          <h3>
            Starting price: ₹{service.startingPrice}
          </h3>

          <p>
            Pricing:{" "}
            {service.pricingType === "negotiable"
              ? "Negotiable"
              : "Fixed"}
          </p>

          <p>
            Estimated completion: {service.estimatedDuration}
          </p>

          <p>
            Maker:{" "}
            {service.maker?.storeName ||
              service.maker?.name ||
              "Local Maker"}
          </p>
        </div>

        <div className="service-request-form">
          <h2>Request this service</h2>

          <p>
            Tell the maker what you need. You can discuss the final price
            with them later.
          </p>

          <form onSubmit={handleSubmit}>
            <label>What do you need?</label>

            <textarea
              value={requirements}
              onChange={(e) => setRequirements(e.target.value)}
              placeholder="Describe what you want the maker to do..."
              rows="5"
              required
            />

            <label>Your budget (optional)</label>

            <input
              type="number"
              min="0"
              value={budget}
              onChange={(e) => setBudget(e.target.value)}
              placeholder="Enter your budget in ₹"
            />

            <label>Preferred completion date (optional)</label>

            <input
              type="date"
              min={new Date().toISOString().split("T")[0]}
              value={preferredDate}
              onChange={(e) => setPreferredDate(e.target.value)}
            />

            <label>Reference images (optional, maximum 5)</label>

            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              onChange={handleImageChange}
            />

            {images.length > 0 && (
              <p>{images.length} image(s) selected.</p>
            )}

            {error && <p className="form-error">{error}</p>}

            <button type="submit" disabled={submitting}>
              {submitting ? "Submitting..." : "Submit Service Request"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
