
import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import "./Admin.css";

export default function AdminSidebar() {
  const navigate = useNavigate();
  const { logout } = useAuth();

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  return (
    <aside className="admin-sidebar">
      <div className="admin-brand">
        <h2>Hunar<span>Hub</span></h2>
        <p>ADMINISTRATION</p>
      </div>

      <div className="admin-nav-section">
        <small>MAIN MENU</small>

        <NavLink to="/admin" end className="admin-nav-link">
          <span>▦</span> Dashboard
        </NavLink>

        <NavLink to="/admin/categories" className="admin-nav-link">
          Categories & Skills
        </NavLink>

        <NavLink to="/admin/sellers" className="admin-nav-link">
          <span>♙</span> Sellers
        </NavLink>

        <NavLink to="/admin/orders" className="admin-nav-link">
          <span>📦</span> Orders
        </NavLink>

        <NavLink to="/admin/approvals" className="admin-nav-link">
          <span>◷</span> Product Approvals
        </NavLink>

        <NavLink to="/admin/service-approvals" className="admin-nav-link">
          <span>🛠</span> Service Approvals
        </NavLink>

        <NavLink to="/admin/service-orders" className="admin-nav-link">
          <span>📋</span> Service Orders
        </NavLink>

        <NavLink to="/admin/service-requests" className="admin-nav-link">
          <span>📨</span> Service Requests
        </NavLink>

        <NavLink to="/admin/products" className="admin-nav-link">
          <span>▤</span> All Products
        </NavLink>
      </div>

      <div className="admin-sidebar-bottom">
        <div className="admin-profile">
          <div className="admin-avatar">A</div>

          <div>
            <strong>Administrator</strong>
            <small>Super Admin</small>
          </div>
        </div>

        <button
          type="button"
          className="admin-logout-button"
          onClick={handleLogout}
        >
          <span>↪</span>
          Logout
        </button>
      </div>
    </aside>
  );
}
