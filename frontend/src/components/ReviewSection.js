
import React, { useCallback, useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import "./css/ReviewSection.css";
import { API_URL } from "../config/api";

function Stars({ value = 0, interactive = false, onChange }) {
  return (
    <div className="review-stars">
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          className={star <= value ? "star filled" : "star"}
          disabled={!interactive}
          onClick={() => onChange?.(star)}
          aria-label={`${star} star${star > 1 ? "s" : ""}`}
        >
          ★
        </button>
      ))}
    </div>
  );
}

export default function ReviewSection({ productId }) {
  const { user, token } = useAuth();

  const [reviews, setReviews] = useState([]);
  const [rating, setRating] = useState(0);
  const [numReviews, setNumReviews] = useState(0);

  const [selectedRating, setSelectedRating] = useState(5);
  const [comment, setComment] = useState("");

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [editingReviewId, setEditingReviewId] = useState(null);

  const isCustomer = user?.role === "customer";

  const myReview = reviews.find(
    (review) =>
      String(review.customer?._id || review.customer) ===
      String(user?.id || user?._id)
  );

  const fetchReviews = useCallback(async () => {
    if (!productId) return;

    try {
      setLoading(true);
      setError("");

      const response = await fetch(
        `${API_URL}/reviews/${productId}`
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message || "Unable to load reviews.");
      }

      setReviews(data.reviews || []);
      setRating(data.rating || 0);
      setNumReviews(data.numReviews || 0);
    } catch (err) {
      setError(err.message || "Unable to load reviews.");
    } finally {
      setLoading(false);
    }
  }, [productId]);

  useEffect(() => {
    fetchReviews();
  }, [fetchReviews]);

  const handleEdit = () => {
    if (!myReview) return;

    setEditingReviewId(myReview._id);
    setSelectedRating(myReview.rating);
    setComment(myReview.comment || "");
    setError("");
    setSuccess("");
  };

  const resetForm = () => {
    setEditingReviewId(null);
    setSelectedRating(5);
    setComment("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!token) {
      setError("Please log in to submit a review.");
      return;
    }

    if (selectedRating < 1 || selectedRating > 5) {
      setError("Please select a star rating.");
      return;
    }

    try {
      setSubmitting(true);
      setError("");
      setSuccess("");

      const isEditing = Boolean(editingReviewId);

      const url = isEditing
        ? `${API_URL}/reviews/${editingReviewId}`
        : `${API_URL}/reviews/${productId}`;

      const response = await fetch(url, {
        method: isEditing ? "PUT" : "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          rating: selectedRating,
          comment,
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message || "Unable to submit review.");
      }

      setSuccess(data.message || "Review saved successfully.");
      resetForm();

      await fetchReviews();
    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!myReview) return;

    if (!window.confirm("Are you sure you want to delete your review?")) {
      return;
    }

    try {
      setError("");
      setSuccess("");

      const response = await fetch(
        `${API_URL}/reviews/${myReview._id}`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message || "Unable to delete review.");
      }

      setSuccess("Your review has been deleted.");
      resetForm();

      await fetchReviews();
    } catch (err) {
      setError(err.message || "Unable to delete review.");
    }
  };

  return (
    <section className="review-section">
      <div className="review-section-heading">
        <div>
          <span className="review-eyebrow">CUSTOMER FEEDBACK</span>
          <h2>Ratings & <i>Reviews.</i></h2>
        </div>

        <div className="review-overview">
          <strong>{Number(rating).toFixed(1)}</strong>
          <div>
            <Stars value={Math.round(rating)} />
            <span>
              {numReviews} {numReviews === 1 ? "review" : "reviews"}
            </span>
          </div>
        </div>
      </div>

      {loading ? (
        <p className="review-message">Loading reviews...</p>
      ) : (
        <>
          {isCustomer && (
            <div className="review-form-card">
              <h3>
                {myReview && !editingReviewId
                  ? "Your review"
                  : editingReviewId
                  ? "Edit your review"
                  : "Share your experience"}
              </h3>

              {myReview && !editingReviewId ? (
                <div className="my-review-actions">
                  <p>You have already reviewed this product.</p>

                  <button type="button" onClick={handleEdit}>
                    Edit review
                  </button>

                  <button
                    type="button"
                    className="review-delete-button"
                    onClick={handleDelete}
                  >
                    Delete review
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit}>
                  <label>Your rating</label>

                  <Stars
                    value={selectedRating}
                    interactive
                    onChange={setSelectedRating}
                  />

                  <label htmlFor="review-comment">
                    Your experience
                  </label>

                  <textarea
                    id="review-comment"
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Tell others what you think about this product..."
                    maxLength={1000}
                    rows={4}
                  />

                  <div className="review-form-footer">
                    <span>{comment.length}/1000 characters</span>

                    <button type="submit" disabled={submitting}>
                      {submitting
                        ? "Saving..."
                        : editingReviewId
                        ? "Update review"
                        : "Submit review"}
                    </button>
                  </div>

                  {editingReviewId && (
                    <button
                      type="button"
                      className="review-cancel-button"
                      onClick={resetForm}
                    >
                      Cancel editing
                    </button>
                  )}
                </form>
              )}
            </div>
          )}

          {success && (
            <p className="review-success">{success}</p>
          )}

          {error && (
            <p className="review-error">{error}</p>
          )}

          <div className="review-list">
            <h3>Customer reviews</h3>

            {reviews.length === 0 ? (
              <div className="review-empty">
                <span>☆</span>
                <p>No reviews yet.</p>
                <small>
                  Be the first to share your experience after delivery.
                </small>
              </div>
            ) : (
              reviews.map((review) => (
                <article className="review-item" key={review._id}>
                  <div className="review-item-top">
                    <div>
                      <strong>
                        {review.customer?.name || "Customer"}
                      </strong>

                      <Stars value={review.rating} />
                    </div>

                    <time>
                      {new Date(review.createdAt).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </time>
                  </div>

                  {review.comment && (
                    <p>{review.comment}</p>
                  )}

                  <span className="verified-review">
                    Verified purchase
                  </span>
                </article>
              ))
            )}
          </div>
        </>
      )}
    </section>
  );
}
