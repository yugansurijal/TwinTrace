import { useEffect, useState } from "react";
import { api } from "./api.js";
import AuthView from "./views/AuthView.jsx";
import DashboardView from "./views/DashboardView.jsx";
import ExperimentView from "./views/ExperimentView.jsx";
import AccountView from "./views/AccountView.jsx";
import Sidebar from "./components/Sidebar.jsx";
import MobileNavigation from "./components/MobileNavigation.jsx";
import LoadingState from "./components/LoadingState.jsx";

export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState("overview");
  const [selectedProject, setSelectedProject] = useState(null);

  useEffect(() => {
    api("/auth/me")
      .then((result) => setUser(result.user))
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  async function logout() {
    try {
      await api("/auth/logout", { method: "POST", body: "{}" });
    } finally {
      setUser(null);
      setView("overview");
      setSelectedProject(null);
    }
  }

  function openProject(project) {
    setSelectedProject(project ?? null);
    setView("experiment");
  }

  if (loading) return <LoadingState />;
  if (!user) return <AuthView onAuthenticated={setUser} />;

  return (
    <div className="app-shell">
      <Sidebar view={view} onNavigate={setView} user={user} onSignOut={logout} />
      <main className="workspace-main">
        {view === "experiment" ? (
          <ExperimentView project={selectedProject} onBack={() => setView("overview")} />
        ) : view === "account" ? (
          <AccountView user={user} onSignOut={logout} />
        ) : (
          <div className="page">
            <DashboardView onOpenProject={openProject} />
          </div>
        )}
      </main>
      <footer className="site-footer">
        <div className="site-footer-inner">
          <span>TwinTrace · Controlled Differential Privacy Testing</span>
          <span>Synthetic data only · Reserved .test destinations</span>
        </div>
      </footer>
      <MobileNavigation view={view} onNavigate={setView} onSignOut={logout} />
    </div>
  );
}
