
import React, { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "../context/AuthContext";
import "./css/ServiceManager.css";
import { API_URL, SERVER_URL } from "../config/api";

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const MAX_IMAGES = 5;

const initialForm = {
  title: "",
  category: "",
  skill: "",
  description: "",
  startingPrice: "",
  pricingType: "negotiable",
  estimatedDuration: "",
};

function imageUrl(image) {
  if (!image) return "";
  if (image.startsWith("http")) return image;

  return `${SERVER_URL}${image.startsWith("/") ? "" : "/"}${image}`;
}

function formatPrice(price) {
  return `₹${Number(price || 0).toLocaleString("en-IN")}`;
}

export default function ServiceManager() {
  const { token } = useAuth();

  // Categories and skills
  const [categories, setCategories] = useState([]);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [categoriesError, setCategoriesError] = useState("");

  // Services
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Messages
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Form
  const [form, setForm] = useState(initialForm);
  const [selectedImages, setSelectedImages] = useState([]);
  const [previews, setPreviews] = useState([]);
  const [existingImages, setExistingImages] = useState([]);
  const [editingId, setEditingId] = useState(null);

  // Preview URL management
  const previewUrlsRef = useRef(new Set());

  // ==========================================
  // FETCH ACTIVE CATEGORIES
  // ==========================================

  useEffect(() => {
    const fetchCategories = async () => {
      try {
        setCategoriesLoading(true);
        setCategoriesError("");

        const response = await fetch(`${API_URL}/categories/active`);
        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
          throw new Error(
            data.message || "Unable to load categories."
          );
        }

        const fetchedCategories = Array.isArray(data.categories)
          ? data.categories
          : [];

        setCategories(fetchedCategories);

        setForm((previous) => ({
          ...previous,
          category: fetchedCategories.some(
            (category) => category.name === previous.category
          )
            ? previous.category
            : fetchedCategories[0]?.name || "",
          skill: "",
        }));
      } catch (err) {
        console.error("Category fetching error:", err);

        setCategoriesError(
          err.message || "Unable to load categories."
        );
      } finally {
        setCategoriesLoading(false);
      }
    };

    fetchCategories();
  }, []);

  // ==========================================
  // SELECTED CATEGORY AND AVAILABLE SKILLS
  // ==========================================

  const selectedCategory = categories.find(
    (category) => category.name === form.category
  );

  const availableSkills = selectedCategory?.skills || [];

  // ==========================================
  // FETCH MAKER SERVICES
  // ==========================================

  const fetchServices = useCallback(async () => {
    if (!token) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError("");

      const response = await fetch(
        `${API_URL}/services/my/listings`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to load your services."
        );
      }

      setServices(data.services || []);
    } catch (err) {
      setError(
        err.message || "Something went wrong while loading services."
      );
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchServices();
  }, [fetchServices]);

  // ==========================================
  // IMAGE PREVIEW CLEANUP
  // ==========================================

  const clearPreviewUrls = () => {
    previewUrlsRef.current.forEach((url) => {
      URL.revokeObjectURL(url);
    });

    previewUrlsRef.current.clear();
  };

  useEffect(() => {
    return () => {
      previewUrlsRef.current.forEach((url) => {
        URL.revokeObjectURL(url);
      });

      previewUrlsRef.current.clear();
    };
  }, []);

  // ==========================================
  // RESET SERVICE FORM
  // ==========================================

  const resetForm = () => {
    clearPreviewUrls();

    setForm({
      ...initialForm,
      category: categories[0]?.name || "",
    });

    setSelectedImages([]);
    setExistingImages([]);
    setPreviews([]);
    setEditingId(null);
    setError("");
  };

  // ==========================================
  // FORM HANDLERS
  // ==========================================

  const handleChange = (event) => {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const handleCategoryChange = (event) => {
    setForm((previous) => ({
      ...previous,
      category: event.target.value,
      skill: "",
    }));
  };

  // ==========================================
  // IMAGE UPLOAD HANDLER
  // ==========================================

  const handleImageChange = (event) => {
    const files = Array.from(event.target.files || []);

    setError("");

    const availableSlots =
      MAX_IMAGES - existingImages.length - selectedImages.length;

    if (files.length > availableSlots) {
      setError(`You can upload a maximum of ${MAX_IMAGES} images.`);
      event.target.value = "";
      return;
    }

    for (const file of files) {
      if (
        !["image/jpeg", "image/png", "image/webp"].includes(file.type)
      ) {
        setError("Only JPG, PNG and WEBP images are allowed.");
        event.target.value = "";
        return;
      }

      if (file.size > MAX_IMAGE_SIZE) {
        setError("Each image must be 5 MB or smaller.");
        event.target.value = "";
        return;
      }
    }

    const newPreviews = files.map((file) => {
      const url = URL.createObjectURL(file);

      previewUrlsRef.current.add(url);

      return {
        name: file.name,
        url,
      };
    });

    setSelectedImages((previous) => [...previous, ...files]);
    setPreviews((previous) => [...previous, ...newPreviews]);

    // Allow selecting the same file again later.
    event.target.value = "";
  };

  // ==========================================
  // REMOVE NEW IMAGE
  // ==========================================

  const removeNewImage = (index) => {
    const selectedPreview = previews[index];

    if (selectedPreview) {
      URL.revokeObjectURL(selectedPreview.url);
      previewUrlsRef.current.delete(selectedPreview.url);
    }

    setSelectedImages((previous) =>
      previous.filter((_, imageIndex) => imageIndex !== index)
    );

    setPreviews((previous) =>
      previous.filter((_, imageIndex) => imageIndex !== index)
    );
  };

  // ==========================================
  // REMOVE EXISTING IMAGE
  // ==========================================

  const removeExistingImage = (image) => {
    setExistingImages((previous) =>
      previous.filter((item) => item !== image)
    );
  };

  // ==========================================
  // EDIT EXISTING SERVICE
  // ==========================================

  const startEditing = (service) => {
    clearPreviewUrls();

    setEditingId(service._id);

    setForm({
      title: service.title || "",
      category: service.category || "",
      skill: service.skill || "",
      description: service.description || "",
      startingPrice: String(service.startingPrice ?? ""),
      pricingType: service.pricingType || "negotiable",
      estimatedDuration: service.estimatedDuration || "",
    });

    setExistingImages(service.images || []);
    setSelectedImages([]);
    setPreviews([]);

    setError("");
    setSuccess("");

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  // ==========================================
  // SUBMIT SERVICE
  // ==========================================

  const handleSubmit = async (event) => {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (!token) {
      setError("Please login to manage your services.");
      return;
    }

    if (categoriesLoading || categories.length === 0) {
      setError("No active categories are available.");
      return;
    }

    if (!selectedCategory) {
      setError("Please select a valid category.");
      return;
    }

    if (
      !form.skill ||
      !availableSkills.includes(form.skill)
    ) {
      setError("Please select a valid skill.");
      return;
    }

    const price = Number(form.startingPrice);

    if (
      !form.title.trim() ||
      !form.description.trim() ||
      !form.estimatedDuration.trim() ||
      form.startingPrice === "" ||
      !Number.isFinite(price) ||
      price < 0
    ) {
      setError(
        "Please complete all required fields with valid information."
      );
      return;
    }

    if (existingImages.length + selectedImages.length > MAX_IMAGES) {
      setError(`A service can have a maximum of ${MAX_IMAGES} images.`);
      return;
    }

    try {
      setSaving(true);

      const body = new FormData();

      Object.entries(form).forEach(([key, value]) => {
        body.append(key, value);
      });

      // Tell the backend which previously uploaded images to keep.
      body.append(
        "existingImages",
        JSON.stringify(existingImages)
      );

      // Attach newly selected images.
      selectedImages.forEach((file) => {
        body.append("images", file);
      });

      const url = editingId
        ? `${API_URL}/services/${editingId}`
        : `${API_URL}/services`;

      const response = await fetch(url, {
        method: editingId ? "PUT" : "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to save service."
        );
      }

      const wasEditing = Boolean(editingId);

      resetForm();

      setSuccess(
        wasEditing
          ? "Service updated and submitted for approval."
          : "Service submitted for approval successfully."
      );

      await fetchServices();
    } catch (err) {
      setError(
        err.message || "Something went wrong while saving the service."
      );
    } finally {
      setSaving(false);
    }
  };

  // ==========================================
  // CHANGE SERVICE AVAILABILITY
  // ==========================================

  const toggleAvailability = async (service) => {
    if (!token) {
      setError("Please login to manage your services.");
      return;
    }

    try {
      setError("");
      setSuccess("");

      const response = await fetch(
        `${API_URL}/services/${service._id}/availability`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            isAvailable: !service.isAvailable,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to update availability."
        );
      }

      setServices((previous) =>
        previous.map((item) =>
          item._id === service._id ? data.service : item
        )
      );
    } catch (err) {
      setError(err.message || "Unable to update availability.");
    }
  };

  // ==========================================
  // DELETE SERVICE
  // ==========================================

  const deleteService = async (service) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${service.title}"?`
    );

    if (!confirmed) return;

    try {
      setError("");
      setSuccess("");

      const response = await fetch(
        `${API_URL}/services/${service._id}`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to delete service."
        );
      }

      setServices((previous) =>
        previous.filter((item) => item._id !== service._id)
      );

      if (editingId === service._id) {
        resetForm();
      }

      setSuccess("Service deleted successfully.");
    } catch (err) {
      setError(err.message || "Unable to delete service.");
    }
  };

  // ==========================================
  // RENDER
  // ==========================================

  return (
    <section className="service-manager">
      <header className="service-manager-heading">
        <span className="service-manager-eyebrow">
          MAKER DASHBOARD
        </span>

        <h1>
          Manage your <i>services.</i>
        </h1>

        <p>
          Offer your skills, showcase your work, and let customers discover
          what you can do.
        </p>
      </header>

      {error && (
        <div className="service-alert error">
          {error}
        </div>
      )}

      {success && (
        <div className="service-alert success">
          {success}
        </div>
      )}

      <div className="service-manager-layout">

        {/* SERVICE FORM */}

        <div className="service-form-card">
          <div className="service-form-heading">
            <h2>{editingId ? "Edit service" : "Add a service"}</h2>

            <p>
              {editingId
                ? "Update your service information."
                : "Tell customers what you can offer."}
            </p>
          </div>

          <form onSubmit={handleSubmit}>

            {/* SERVICE TITLE */}

            <div className="service-field">
              <label htmlFor="service-title">
                Service title
              </label>

              <input
                id="service-title"
                name="title"
                value={form.title}
                onChange={handleChange}
                placeholder="e.g. Custom blouse stitching"
                required
              />
            </div>

            {/* DYNAMIC CATEGORY */}

            <div className="service-field">
              <label htmlFor="service-category">
                Profession / Category
              </label>

              <select
                id="service-category"
                name="category"
                value={form.category}
                onChange={handleCategoryChange}
                required
                disabled={
                  categoriesLoading || categories.length === 0
                }
              >
                <option value="">
                  {categoriesLoading
                    ? "Loading categories..."
                    : "Select a category"}
                </option>

                {categories.map((category) => (
                  <option
                    key={category._id}
                    value={category.name}
                  >
                    {category.name}
                  </option>
                ))}
              </select>

              {categoriesError && (
                <small className="service-alert error">
                  {categoriesError}
                </small>
              )}

              {!categoriesLoading &&
                !categoriesError &&
                categories.length === 0 && (
                  <small>
                    No active categories available. Contact the administrator.
                  </small>
                )}
            </div>

            {/* DYNAMIC SKILL */}

            <div className="service-field">
              <label htmlFor="service-skill">
                Skill / Craft
              </label>

              <select
                id="service-skill"
                name="skill"
                value={form.skill}
                onChange={handleChange}
                required
                disabled={
                  !form.category || availableSkills.length === 0
                }
              >
                <option value="">
                  {availableSkills.length === 0
                    ? "No skills available"
                    : "Select a skill"}
                </option>

                {availableSkills.map((skill, index) => (
                  <option
                    key={`${skill}-${index}`}
                    value={skill}
                  >
                    {skill}
                  </option>
                ))}
              </select>

              {form.category && availableSkills.length === 0 && (
                <small>
                  No skills have been added to this category yet.
                  Please contact the administrator.
                </small>
              )}
            </div>

            {/* DESCRIPTION */}

            <div className="service-field">
              <label htmlFor="service-description">
                Description
              </label>

              <textarea
                id="service-description"
                name="description"
                value={form.description}
                onChange={handleChange}
                rows="5"
                placeholder="Describe your service, materials, skills and what customers can expect..."
                required
              />
            </div>

            {/* PRICE AND PRICING TYPE */}

            <div className="service-form-row">
              <div className="service-field">
                <label htmlFor="service-price">
                  Starting price (₹)
                </label>

                <input
                  id="service-price"
                  type="number"
                  name="startingPrice"
                  min="0"
                  step="0.01"
                  value={form.startingPrice}
                  onChange={handleChange}
                  placeholder="e.g. 500"
                  required
                />
              </div>

              <div className="service-field">
                <label htmlFor="service-pricing">
                  Pricing type
                </label>

                <select
                  id="service-pricing"
                  name="pricingType"
                  value={form.pricingType}
                  onChange={handleChange}
                >
                  <option value="negotiable">
                    Negotiable
                  </option>

                  <option value="fixed">
                    Fixed price
                  </option>
                </select>
              </div>
            </div>

            {/* ESTIMATED DURATION */}

            <div className="service-field">
              <label htmlFor="service-duration">
                Estimated completion time
              </label>

              <input
                id="service-duration"
                name="estimatedDuration"
                value={form.estimatedDuration}
                onChange={handleChange}
                placeholder="e.g. 3–5 days"
                required
              />
            </div>

            {/* SERVICE IMAGES */}

            <div className="service-field">
              <label htmlFor="service-images">
                Service images
              </label>

              <input
                id="service-images"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                onChange={handleImageChange}
                disabled={
                  existingImages.length + selectedImages.length >=
                  MAX_IMAGES
                }
              />

              <small>
                JPG, PNG or WEBP · Up to 5 images · 5 MB each
              </small>
            </div>

            {/* IMAGE PREVIEWS */}

            {(existingImages.length > 0 || previews.length > 0) && (
              <div className="service-image-grid">

                {existingImages.map((image) => (
                  <div
                    className="service-image-preview"
                    key={image}
                  >
                    <img
                      src={imageUrl(image)}
                      alt="Existing service"
                    />

                    <button
                      type="button"
                      onClick={() => removeExistingImage(image)}
                      aria-label="Remove existing image"
                    >
                      ×
                    </button>
                  </div>
                ))}

                {previews.map((preview, index) => (
                  <div
                    className="service-image-preview"
                    key={preview.url}
                  >
                    <img
                      src={preview.url}
                      alt={preview.name}
                    />

                    <button
                      type="button"
                      onClick={() => removeNewImage(index)}
                      aria-label="Remove selected image"
                    >
                      ×
                    </button>
                  </div>
                ))}

              </div>
            )}

            {/* FORM ACTIONS */}

            <div className="service-form-actions">
              <button
                type="submit"
                className="service-primary-button"
                disabled={
                  saving ||
                  categoriesLoading ||
                  categories.length === 0
                }
              >
                {saving
                  ? "Saving..."
                  : editingId
                    ? "Update service"
                    : "Submit for approval"}
              </button>

              {editingId && (
                <button
                  type="button"
                  className="service-cancel-button"
                  onClick={resetForm}
                  disabled={saving}
                >
                  Cancel
                </button>
              )}
            </div>

          </form>
        </div>

        {/* SERVICE LIST */}

        <div className="service-list-section">
          <div className="service-list-heading">
            <div>
              <h2>My Services</h2>

              <p>
                {services.length} service
                {services.length === 1 ? "" : "s"} listed
              </p>
            </div>

            <button
              type="button"
              className="service-refresh-button"
              onClick={fetchServices}
              disabled={loading}
            >
              {loading ? "Loading..." : "↻ Refresh"}
            </button>
          </div>

          {loading ? (
            <p className="service-empty-message">
              Loading your services...
            </p>
          ) : services.length === 0 ? (
            <div className="service-empty-message">
              <h3>No services listed yet</h3>
              <p>Your submitted services will appear here.</p>
            </div>
          ) : (
            <div className="service-list">

              {services.map((service) => (
                <article
                  className="service-card"
                  key={service._id}
                >

                  <div className="service-card-images">
                    {service.images?.length > 0 ? (
                      <img
                        src={imageUrl(service.images[0])}
                        alt={service.title}
                      />
                    ) : (
                      <div className="service-no-image">
                        No image
                      </div>
                    )}
                  </div>

                  <div className="service-card-content">

                    <div className="service-card-top">
                      <span
                        className={`service-status ${
                          service.status || "pending"
                        }`}
                      >
                        {service.status || "pending"}
                      </span>

                      <span className="service-category">
                        {service.category} ·{" "}
                        {service.skill || "Skill not specified"}
                      </span>
                    </div>

                    <h3>{service.title}</h3>

                    <p className="service-card-description">
                      {service.description}
                    </p>

                    <strong>
                      {formatPrice(service.startingPrice)}
                    </strong>

                    <small>
                      {service.pricingType === "negotiable"
                        ? "Negotiable"
                        : "Fixed price"}{" "}
                      · {service.estimatedDuration}
                    </small>

                    {service.status === "rejected" &&
                      service.rejectionReason && (
                        <p className="service-rejection">
                          Reason: {service.rejectionReason}
                        </p>
                      )}

                    <div className="service-card-actions">
                      <button
                        type="button"
                        onClick={() => startEditing(service)}
                      >
                        Edit
                      </button>

                      <button
                        type="button"
                        onClick={() => toggleAvailability(service)}
                        disabled={service.status !== "approved"}
                        title={
                          service.status !== "approved"
                            ? "Only approved services can change availability"
                            : ""
                        }
                      >
                        {service.isAvailable
                          ? "Mark unavailable"
                          : "Mark available"}
                      </button>

                      <button
                        type="button"
                        className="service-delete-button"
                        onClick={() => deleteService(service)}
                      >
                        Delete
                      </button>
                    </div>

                    {service.status === "approved" && (
                      <small className="service-availability">
                        {service.isAvailable
                          ? "Visible to customers when available"
                          : "Currently hidden from customers"}
                      </small>
                    )}

                  </div>
                </article>
              ))}

            </div>
          )}
        </div>

      </div>
    </section>
  );
}
