
import { Outlet } from "react-router-dom";
import AdminSidebar from "./AdminSidebar";
import "./Admin.css";

export default function AdminLayout() {
  return (
    <div className="admin-layout">
      <AdminSidebar />

      <main className="admin-main">
        <header className="admin-topbar">
          <div>
            <h3>HunarHub Management</h3>
            <p>Manage your marketplace operations</p>
          </div>

          <div className="admin-topbar-right">
            <span className="admin-status-dot"></span>
            <span>System Online</span>
          </div>
        </header>

        <section className="admin-content">
          <Outlet />
        </section>
      </main>
    </div>
  );
}
