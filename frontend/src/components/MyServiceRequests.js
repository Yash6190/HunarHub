
import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import "../components/css/MyServiceRequests.css";
import { API_URL, SERVER_URL } from "../config/api";

const FILTERS = [
  ["all", "All"],
  ["accepted", "Accepted"],
  ["pending", "Pending"],
  ["completed", "Completed"],
  ["rejected", "Declined"],
];

const RANK = {
  accepted: 0,
  pending: 1,
  completed: 2,
  rejected: 3,
};

const NOTES = {
  pending: "Waiting for the maker to respond.",
  accepted: "The maker accepted your request. You can now chat to finalise details.",
  completed: "This service has been completed.",
  rejected: "The maker declined this request.",
};

const imageUrl = (image) => {
  if (!image) return "";

  return image.startsWith("http")
    ? image
    : `${SERVER_URL}${image.startsWith("/") ? "" : "/"}${image}`;
};

const formatDate = (value) =>
  value
    ? new Date(value).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "Not specified";

const status = (request) =>
  String(request.status || "pending").toLowerCase();

export default function MyServiceRequests() {
  const { token } = useAuth();
  const navigate = useNavigate();

  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const fetchRequests = async () => {
      if (!token) {
        setError("Please log in to view your service requests.");
        setLoading(false);
        return;
      }

      setLoading(true);
      setError("");

      try {
        const response = await fetch(
          `${API_URL}/service-requests/my`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.message || "Unable to load your service requests."
          );
        }

        setRequests(
          Array.isArray(data) ? data : data.requests || []
        );
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchRequests();
  }, [token, attempt]);

  const visible = useMemo(
    () =>
      requests
        .filter(
          (r) => filter === "all" || status(r) === filter
        )
        .sort(
          (a, b) =>
            (RANK[status(a)] ?? 4) -
            (RANK[status(b)] ?? 4)
        ),
    [requests, filter]
  );

  if (loading) {
    return (
      <div className="msr-page msr-message">
        Loading your requests...
      </div>
    );
  }

  return (
    <main className="msr-page">
      <header className="msr-header">
        <h1>My service requests</h1>
        <p>
          Keep track of the services you have requested from makers.
        </p>
      </header>

      {error && (
        <div className="msr-error" role="alert">
          <span>{error}</span>

          {token && (
            <button onClick={() => setAttempt(attempt + 1)}>
              Try again
            </button>
          )}
        </div>
      )}

      {!error && requests.length === 0 && (
        <div className="msr-empty">
          <h2>No service requests yet</h2>
          <p>
            Explore available services and find a maker for your needs.
          </p>
          <button
            className="msr-primary"
            onClick={() => navigate("/services")}
          >
            Explore services
          </button>
        </div>
      )}

      {requests.length > 0 && (
        <div className="msr-filters">
          {FILTERS.map(([id, label]) => (
            <button
              key={id}
              aria-pressed={filter === id}
              onClick={() => setFilter(id)}
            >
              {label} (
                {id === "all"
                  ? requests.length
                  : requests.filter((r) => status(r) === id).length}
              )
            </button>
          ))}
        </div>
      )}

      <div className="msr-list">
        {visible.map((request) => {
          const state = status(request);
          const service = request.service || {};
          const maker = request.maker || {};

          return (
            <article
              className={`msr-card ${state}`}
              key={request._id}
            >
              <aside className="msr-service">
                {service.images?.[0] ? (
                  <img
                    src={imageUrl(service.images[0])}
                    alt={service.title || "Service"}
                  />
                ) : (
                  <div className="msr-noimage">
                    No image
                  </div>
                )}

                <span className="msr-label">
                  Requested service
                </span>

                <h2>{service.title || "Service"}</h2>

                {service.category && (
                  <span className="msr-pill">
                    {service.category}
                  </span>
                )}
              </aside>

              <div className="msr-body">
                <div className="msr-head">
                  <div>
                    <span className="msr-label accent">
                      Maker
                    </span>

                    <h3>
                      {maker.storeName ||
                        maker.name ||
                        "Not available"}
                    </h3>
                  </div>

                  <span className={`msr-status ${state}`}>
                    {state === "rejected" ? "Declined" : state}
                  </span>
                </div>

                <div className="msr-requirements">
                  <span className="msr-label">
                    Your requirements
                  </span>
                  <p>{request.requirements}</p>
                </div>

                <dl className="msr-info">
                  <div>
                    <dt>Budget</dt>
                    <dd>
                      {request.budget !== null &&
                      request.budget !== undefined
                        ? `₹${Number(
                            request.budget
                          ).toLocaleString("en-IN")}`
                        : "Not specified"}
                    </dd>
                  </div>

                  <div>
                    <dt>Preferred date</dt>
                    <dd>
                      {formatDate(request.preferredDate)}
                    </dd>
                  </div>

                  <div>
                    <dt>Requested on</dt>
                    <dd>
                      {formatDate(request.createdAt)}
                    </dd>
                  </div>
                </dl>

                {request.referenceImages?.length > 0 && (
                  <div className="msr-refs">
                    <span className="msr-label">
                      Reference images
                    </span>

                    <div>
                      {request.referenceImages.map(
                        (image, index) => (
                          <a
                            key={index}
                            href={imageUrl(image)}
                            target="_blank"
                            rel="noreferrer"
                          >
                            <img
                              src={imageUrl(image)}
                              alt={`Reference ${index + 1}`}
                            />
                          </a>
                        )
                      )}
                    </div>
                  </div>
                )}

                <div className="msr-foot">
                  <p>{NOTES[state]}</p>

                  {state === "accepted" && (
                    <button
                      className="msr-primary"
                      onClick={() =>
                        navigate(`/conversations/${request._id}`)
                      }
                    >
                      Message maker
                    </button>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </main>
  );
}
