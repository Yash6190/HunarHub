
import { useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { API_URL } from "../config/api";
import "./Admin.css";

export default function AdminCategories() {
  const { token } = useAuth();

  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [skills, setSkills] = useState([]);
  const [skillInput, setSkillInput] = useState("");

  const fetchCategories = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await fetch(`${API_URL}/categories`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to fetch categories.");
      }

      setCategories(data.categories || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) fetchCategories();
  }, [token]);

  const resetForm = () => {
    setName("");
    setDescription("");
    setSkills([]);
    setSkillInput("");
    setEditingId(null);
    setShowForm(false);
  };

  const addSkill = () => {
    const value = skillInput.trim();

    if (!value) return;

    const exists = skills.some(
      (skill) => skill.toLowerCase() === value.toLowerCase()
    );

    if (exists) {
      setError("This skill already exists.");
      return;
    }

    setSkills((prev) => [...prev, value]);
    setSkillInput("");
    setError("");
  };

  const removeSkill = (skillToRemove) => {
    setSkills((prev) =>
      prev.filter((skill) => skill !== skillToRemove)
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!name.trim()) {
      setError("Category name is required.");
      return;
    }

    try {
      setSaving(true);
      setError("");

      const isEditing = Boolean(editingId);

      const response = await fetch(
        isEditing
          ? `${API_URL}/categories/${editingId}`
          : `${API_URL}/categories`,
        {
          method: isEditing ? "PUT" : "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            name,
            description,
            skills,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to save category.");
      }

      resetForm();
      await fetchCategories();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (category) => {
    setEditingId(category._id);
    setName(category.name);
    setDescription(category.description || "");
    setSkills(category.skills || []);
    setSkillInput("");
    setError("");
    setShowForm(true);
  };

  const toggleStatus = async (category) => {
    try {
      setError("");

      const response = await fetch(
        `${API_URL}/categories/${category._id}/status`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            isActive: !category.isActive,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Failed to update category status."
        );
      }

      await fetchCategories();
    } catch (err) {
      setError(err.message);
    }
  };

  const activeCount = categories.filter(
    (category) => category.isActive
  ).length;

  const totalSkills = categories.reduce(
    (total, category) => total + (category.skills?.length || 0),
    0
  );

  return (
    <div className="admin-orders-page">
      <div className="admin-orders-heading">
        <div>
          <span className="admin-eyebrow">MARKETPLACE MANAGEMENT</span>
          <h1>Categories & Skills</h1>
          <p>Manage the categories and skills available on HunarHub.</p>
        </div>

        <button
          type="button"
          className="admin-primary-btn"
          onClick={() => {
            resetForm();
            setShowForm(true);
            setError("");
          }}
        >
          + Add Category
        </button>
      </div>

      {error && (
        <div className="admin-orders-error">
          {error}
        </div>
      )}

      <div className="admin-order-stats">
        <div className="admin-order-stat">
          <span>Total Categories</span>
          <strong>{categories.length}</strong>
        </div>

        <div className="admin-order-stat">
          <span>Active Categories</span>
          <strong>{activeCount}</strong>
        </div>

        <div className="admin-order-stat">
          <span>Total Skills</span>
          <strong>{totalSkills}</strong>
        </div>
      </div>

      {showForm && (
        <div className="admin-orders-panel admin-category-form">
          <div className="admin-orders-toolbar">
            <div>
              <h2>{editingId ? "Edit Category" : "Create Category"}</h2>
              <p>Add a category and its associated skills.</p>
            </div>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="admin-category-field">
              <label>Category Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Carpenter"
                required
              />
            </div>

            <div className="admin-category-field">
              <label>Description</label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe this category..."
                rows={3}
              />
            </div>

            <div className="admin-category-field">
              <label>Skills</label>

              <div className="admin-category-skill-input">
                <input
                  type="text"
                  value={skillInput}
                  onChange={(e) => setSkillInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addSkill();
                    }
                  }}
                  placeholder="Enter a skill..."
                />

                <button
                  type="button"
                  onClick={addSkill}
                  className="admin-primary-btn"
                >
                  Add Skill
                </button>
              </div>

              <div className="admin-category-skills">
                {skills.map((skill) => (
                  <span key={skill} className="admin-category-skill">
                    {skill}

                    <button
                      type="button"
                      onClick={() => removeSkill(skill)}
                      aria-label={`Remove ${skill}`}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            </div>

            <div className="admin-category-actions">
              <button
                type="button"
                className="admin-category-cancel"
                onClick={resetForm}
                disabled={saving}
              >
                Cancel
              </button>

              <button
                type="submit"
                className="admin-primary-btn"
                disabled={saving}
              >
                {saving
                  ? "Saving..."
                  : editingId
                    ? "Save Changes"
                    : "Create Category"}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="admin-orders-panel">
        <div className="admin-orders-toolbar">
          <div>
            <h2>All Categories</h2>
            <p>{categories.length} categories available</p>
          </div>
        </div>

        {loading ? (
          <div className="admin-orders-message">
            Loading categories...
          </div>
        ) : categories.length === 0 ? (
          <div className="admin-orders-message">
            No categories found. Create your first category.
          </div>
        ) : (
          <div className="admin-category-grid">
            {categories.map((category) => (
              <div
                className="admin-category-card"
                key={category._id}
              >
                <div className="admin-category-card-header">
                  <div>
                    <h3>{category.name}</h3>

                    <span
                      className={`admin-order-status ${
                        category.isActive ? "success" : "neutral"
                      }`}
                    >
                      {category.isActive ? "Active" : "Inactive"}
                    </span>
                  </div>

                  <span className="admin-category-skill-count">
                    {category.skills?.length || 0} skills
                  </span>
                </div>

                <p className="admin-category-description">
                  {category.description || "No description provided."}
                </p>

                <div className="admin-category-card-skills">
                  {category.skills?.length > 0 ? (
                    category.skills.map((skill) => (
                      <span key={skill}>{skill}</span>
                    ))
                  ) : (
                    <small>No skills added yet.</small>
                  )}
                </div>

                <div className="admin-category-card-actions">
                  <button
                    type="button"
                    onClick={() => handleEdit(category)}
                  >
                    Edit
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleStatus(category)}
                  >
                    {category.isActive ? "Deactivate" : "Activate"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
