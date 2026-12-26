import { NavLink, Link, Outlet, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../AuthContext.jsx";
import OnboardingLauncher from "./onboarding/OnboardingLauncher.jsx";

const NAV_ICONS = {
  dashboard: "M3 12h7V3H3v9zm0 9h7v-6H3v6zm11 0h7V10h-7v11zm0-18v5h7V3h-7z",
  projects: "M3 5h6l2 2h10v12H3V5z",
  lab: "M9 3h6v5l4 10a2 2 0 0 1-2 3H7a2 2 0 0 1-2-3L9 8V3z",
  experiments: "M12 8v4l3 3M12 3a9 9 0 1 0 9 9 9 9 0 0 0-9-9z",
  reports: "M6 2h9l5 5v15H6V2zM14 2v6h6",
  settings: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm8-3a8 8 0 0 1-.4 2.4l2 1.6-2 3.4-2.4-1a8 8 0 0 1-2 1.2L14.8 22h-4l-.4-2.4a8 8 0 0 1-2-1.2l-2.4 1-2-3.4 2-1.6A8 8 0 0 1 4 12a8 8 0 0 1 .4-2.4l-2-1.6 2-3.4 2.4 1a8 8 0 0 1 2-1.2L9.2 2h4l.4 2.4a8 8 0 0 1 2 1.2l2.4-1 2 3.4-2 1.6A8 8 0 0 1 20 9z"
};

function NavIcon({ path }) {
  return (
    <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d={path} />
    </svg>
  );
}

export default function AppShell() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  async function handleLogout() {
    await logout();
    navigate("/login");
  }

  const crumb = {
    "/app": "Dashboard",
    "/app/projects": "Projects",
    "/app/lab": "Authentication Lab",
    "/app/experiments": "Experiment history",
    "/app/reports": "Reports",
    "/app/settings": "Account settings"
  }[location.pathname] ?? "TwinTrace";

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Link to="/app" className="sidebar-brand" style={{ textDecoration: "none" }}>
          <img src="/twintrace-logo.png" alt="TwinTrace" style={{ width: "auto", height: 36, borderRadius: 0 }} />
        </Link>
        <nav className="nav" data-tour="sidebar-nav">
          <div className="nav-section">Workspace</div>
          <NavLink to="/app" end className={({ isActive }) => `nav-link${isActive ? " active" : ""}`}>
            <NavIcon path={NAV_ICONS.dashboard} /> Dashboard
          </NavLink>
          <NavLink to="/app/projects" data-tour="nav-projects" className={({ isActive }) => `nav-link${isActive ? " active" : ""}`}>
            <NavIcon path={NAV_ICONS.projects} /> Projects
          </NavLink>
          <NavLink to="/app/lab" data-tour="nav-lab" className={({ isActive }) => `nav-link${isActive ? " active" : ""}`}>
            <NavIcon path={NAV_ICONS.lab} /> Authentication Lab
          </NavLink>
          <div className="nav-section">Testing</div>
          <NavLink to="/app/experiments" className={({ isActive }) => `nav-link${isActive ? " active" : ""}`}>
            <NavIcon path={NAV_ICONS.experiments} /> Experiment history
          </NavLink>
          <NavLink to="/app/reports" className={({ isActive }) => `nav-link${isActive ? " active" : ""}`}>
            <NavIcon path={NAV_ICONS.reports} /> Reports
          </NavLink>
          <div className="nav-section">Account</div>
          <NavLink to="/app/settings" className={({ isActive }) => `nav-link${isActive ? " active" : ""}`}>
            <NavIcon path={NAV_ICONS.settings} /> Settings
          </NavLink>
        </nav>
        <div className="sidebar-footer">
          Controlled experiments only.
          <br />
          All destinations are local simulations.
        </div>
      </aside>
      <div className="main">
        <header className="topbar">
          <div className="crumb">
            <strong>{crumb}</strong>
          </div>
          <div className="topbar-actions">
            <OnboardingLauncher />
            <span className="user-chip">
              <span className="avatar">{(user?.displayName || user?.email || "?").slice(0, 1).toUpperCase()}</span>
              <span>{user?.email}</span>
            </span>
            <button className="btn-ghost btn-sm" onClick={handleLogout}>Sign out</button>
          </div>
        </header>
        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
