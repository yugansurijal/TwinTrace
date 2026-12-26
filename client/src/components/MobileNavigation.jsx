import { IconGrid, IconPulse, IconUser, IconLogout } from "./Icons.jsx";

const ITEMS = [
  { id: "overview", label: "Overview", icon: IconGrid },
  { id: "experiment", label: "Demo app", icon: IconPulse },
  { id: "account", label: "Account", icon: IconUser },
  { id: "signout", label: "Sign out", icon: IconLogout }
];

export default function MobileNavigation({ view, onNavigate, onSignOut }) {
  return (
    <nav className="mobile-nav" aria-label="Primary">
      {ITEMS.map((item) => {
        const Icon = item.icon;
        return (
          <button
            key={item.id}
            type="button"
            className={`mobile-nav-item${item.id !== "signout" && view === item.id ? " active" : ""}`}
            onClick={() => (item.id === "signout" ? onSignOut() : onNavigate(item.id))}
          >
            <Icon size={19} />
            {item.label}
          </button>
        );
      })}
    </nav>
  );
}
