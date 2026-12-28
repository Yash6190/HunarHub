
import { useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { API_URL } from "../config/api";
import "./Admin.css";

export default function AdminDashboard() {
  const { token } = useAuth();

  const [stats, setStats] = useState({
    totalSellers: 0,
    totalProducts: 0,
    pendingProducts: 0,
    approvedProducts: 0,
    rejectedProducts: 0,
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const response = await fetch(
          `${API_URL}/admin/stats`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Unable to load statistics");
        }

        setStats(data);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    if (token) fetchStats();
  }, [token]);

  const statCards = [
    {
      title: "Total Sellers",
      value: stats.totalSellers,
      icon: "♙",
      description: "Registered makers",
    },
    {
      title: "Total Products",
      value: stats.totalProducts,
      icon: "▤",
      description: "All marketplace listings",
    },
    {
      title: "Pending Approvals",
      value: stats.pendingProducts,
      icon: "◷",
      description: "Awaiting review",
    },
    {
      title: "Approved Products",
      value: stats.approvedProducts,
      icon: "✓",
      description: "Published listings",
    },
  ];

  return (
    <div className="admin-dashboard">
      <div className="admin-page-heading">
        <div>
          <h1>Dashboard Overview</h1>
          <p>Here's what's happening with your marketplace.</p>
        </div>
      </div>

      {error && <div className="admin-error">{error}</div>}

      <div className="admin-stats-grid">
        {statCards.map((card) => (
          <div className="admin-stat-card" key={card.title}>
            <div className="admin-stat-top">
              <span>{card.title}</span>
              <div className="admin-stat-icon">{card.icon}</div>
            </div>

            <h2>{loading ? "..." : card.value}</h2>
            <p>{card.description}</p>
          </div>
        ))}
      </div>

      <div className="admin-dashboard-grid">
        <div className="admin-panel">
          <div className="admin-panel-heading">
            <h3>Product Approval Summary</h3>
            <span>Current status</span>
          </div>

          <div className="admin-summary-row">
            <span>Approved</span>
            <strong>{loading ? "..." : stats.approvedProducts}</strong>
          </div>

          <div className="admin-progress-track">
            <div
              className="admin-progress approved"
              style={{
                width: `${
                  stats.totalProducts
                    ? (stats.approvedProducts / stats.totalProducts) * 100
                    : 0
                }%`,
              }}
            />
          </div>

          <div className="admin-summary-row">
            <span>Pending</span>
            <strong>{loading ? "..." : stats.pendingProducts}</strong>
          </div>

          <div className="admin-progress-track">
            <div
              className="admin-progress pending"
              style={{
                width: `${
                  stats.totalProducts
                    ? (stats.pendingProducts / stats.totalProducts) * 100
                    : 0
                }%`,
              }}
            />
          </div>

          <div className="admin-summary-row">
            <span>Rejected</span>
            <strong>{loading ? "..." : stats.rejectedProducts}</strong>
          </div>

          <div className="admin-progress-track">
            <div
              className="admin-progress rejected"
              style={{
                width: `${
                  stats.totalProducts
                    ? (stats.rejectedProducts / stats.totalProducts) * 100
                    : 0
                }%`,
              }}
            />
          </div>
        </div>

        <div className="admin-panel admin-welcome-panel">
          <div className="admin-welcome-icon">✦</div>
          <h3>Welcome to HunarHub</h3>
          <p>
            Manage sellers, review product submissions, and keep
            your marketplace running smoothly.
          </p>
        </div>
      </div>
    </div>
  );
}
