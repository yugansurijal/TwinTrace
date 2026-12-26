import BrandLogo from "./BrandLogo.jsx";

const NAV_ITEMS = [
  { id: "overview", label: "Overview" },
  { id: "experiment", label: "Demo application" },
  { id: "account", label: "Account" }
];

const VIEW_TITLES = {
  overview: "TwinTrace Workspace",
  experiment: "Differential Privacy Audit",
  account: "User Account"
};

export default function Sidebar({ view, onNavigate, user, onSignOut }) {
  return (
    <>
      <header className="global-nav">
        <div className="global-nav-inner">
          <a className="global-nav-brand" href="/app.html" aria-label="TwinTrace workspace">
            <BrandLogo variant="light" height={18} />
          </a>

          <nav className="global-nav-links" aria-label="Primary">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`global-nav-link${view === item.id ? " active" : ""}`}
                onClick={() => onNavigate(item.id)}
              >
                {item.label}
              </button>
            ))}
            <a className="global-nav-link" href="/index.html">
              Demo target
            </a>
          </nav>

          <div className="global-nav-actions">
            <span className="global-nav-user" title={user.email}>
              {user.email}
            </span>
            <button type="button" className="global-nav-signout" onClick={onSignOut}>
              Sign out
            </button>
          </div>
        </div>
      </header>

      <div className="sub-nav-frosted">
        <div className="sub-nav-inner">
          <span className="sub-nav-title">{VIEW_TITLES[view] ?? "TwinTrace"}</span>
          <div className="sub-nav-right">
            <div className="sub-nav-links">
              <button
                type="button"
                className={`sub-nav-link${view === "overview" ? " active" : ""}`}
                onClick={() => onNavigate("overview")}
              >
                Projects
              </button>
              <button
                type="button"
                className={`sub-nav-link${view === "experiment" ? " active" : ""}`}
                onClick={() => onNavigate("experiment")}
              >
                Four-run test
              </button>
            </div>
            <button
              type="button"
              className="primary-button primary-button--sm"
              onClick={() => onNavigate("experiment")}
            >
              Run audit
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
