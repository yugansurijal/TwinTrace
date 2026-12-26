import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, formatDateTime } from "../api.js";
import { useAuth } from "../AuthContext.jsx";
import { ErrorBanner, WarnBanner } from "../components/ui.jsx";

export default function Settings() {
  const { user, refresh } = useAuth();
  const navigate = useNavigate();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [busy, setBusy] = useState(false);

  async function handleChangePassword(event) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      await api.changePassword({ currentPassword, newPassword });
      setSuccess("Password changed. All other sessions remain valid.");
      setCurrentPassword("");
      setNewPassword("");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleLogoutAll() {
    setBusy(true);
    try {
      await api.logoutAll();
      navigate("/login");
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Account settings</h1>
          <p className="lead">Manage your credentials and active sessions.</p>
        </div>
      </div>

      <div className="grid grid-2">
        <div className="card" data-tour="settings-account">
          <h2>Account</h2>
          <div className="kv-grid">
            <span className="k">Email</span>
            <span className="v">{user?.email}</span>
            <span className="k">Display name</span>
            <span className="v">{user?.displayName ?? "None"}</span>
            <span className="k">Member since</span>
            <span className="v">{formatDateTime(user?.createdAt)}</span>
          </div>
          <hr className="divider" />
          <h3>Security notes</h3>
          <p className="small muted">
            Passwords are hashed with scrypt (N=16384, r=8, p=1) and never stored in plaintext.
            Sessions are server-side, referenced by a hashed random token in an HttpOnly,
            SameSite=Lax cookie. In production the cookie is marked Secure.
          </p>
        </div>

        <div>
          <div className="card" data-tour="settings-account">
            <h2>Change password</h2>
            <ErrorBanner message={error} />
            {success && <div className="form-success">{success}</div>}
            <form onSubmit={handleChangePassword}>
              <div className="field">
                <label htmlFor="current">Current password</label>
                <input id="current" type="password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} autoComplete="current-password" required />
              </div>
              <div className="field">
                <label htmlFor="new">New password</label>
                <input id="new" type="password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} autoComplete="new-password" required minLength={8} />
              </div>
              <button type="submit" className="btn-primary" disabled={busy}>
                {busy ? "Saving…" : "Change password"}
              </button>
            </form>
          </div>

          <div className="card" style={{ marginTop: 18 }}>
            <h2>Sessions</h2>
            <p className="small muted">
              Signed in on other devices? Signing out everywhere revokes every session of this
              account, including this one.
            </p>
            <WarnBanner>
              <strong>Sign out everywhere</strong> immediately invalidates all sessions.
            </WarnBanner>
            <button className="btn btn-danger" onClick={handleLogoutAll} disabled={busy}>
              Sign out everywhere
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
