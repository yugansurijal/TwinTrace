import { useEffect, useState } from "react";
import { api } from "../api.js";
import PageHeader from "../components/PageHeader.jsx";
import { IconLogout } from "../components/Icons.jsx";

export default function AccountView({ user, onSignOut }) {
  const [projectCount, setProjectCount] = useState(null);

  useEffect(() => {
    let cancelled = false;
    api("/projects")
      .then((result) => {
        if (!cancelled) setProjectCount(result.projects.length);
      })
      .catch(() => {
        if (!cancelled) setProjectCount("unavailable");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="page page--narrow">
      <PageHeader
        overline="ACCOUNT"
        title="User account"
        intro="Details of this workspace and its session."
      />

      <div className="card" style={{ padding: "8px 22px", marginTop: 26 }}>
        <div className="definition-list">
          <dl style={{ margin: 0 }}>
            <div className="definition-row">
              <dt>Signed in as</dt>
              <dd>{user.email}</dd>
            </div>
            <div className="definition-row">
              <dt>Role</dt>
              <dd>Workspace owner</dd>
            </div>
            <div className="definition-row">
              <dt>Member since</dt>
              <dd>{new Date(user.createdAt).toLocaleDateString()}</dd>
            </div>
            <div className="definition-row">
              <dt>Projects</dt>
              <dd>{projectCount ?? "…"}</dd>
            </div>
            <div className="definition-row">
              <dt>Session</dt>
              <dd>HTTP-only cookie · expires after 7 days</dd>
            </div>
            <div className="definition-row">
              <dt>Testing scope</dt>
              <dd>Built-in controlled demo · synthetic data only</dd>
            </div>
          </dl>
        </div>
      </div>

      <div style={{ marginTop: 20 }}>
        <button type="button" className="danger-button" onClick={onSignOut}>
          <IconLogout size={15} />
          Sign out of TwinTrace
        </button>
      </div>
    </div>
  );
}
