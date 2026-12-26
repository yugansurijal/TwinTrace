import { useState } from "react";
import { api } from "../api.js";
import BrandLogo from "../components/BrandLogo.jsx";
import PrimaryButton from "../components/PrimaryButton.jsx";
import { IconLock, IconAlertCircle } from "../components/Icons.jsx";

export default function AuthView({ onAuthenticated }) {
  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const result = await api(`/auth/${mode}`, {
        method: "POST",
        body: JSON.stringify({ email, password })
      });
      onAuthenticated(result.user);
    } catch (problem) {
      setError(problem.message);
    } finally {
      setBusy(false);
    }
  }

  function switchMode() {
    setMode(mode === "login" ? "register" : "login");
    setError("");
  }

  return (
    <main className="auth-layout">
      <section className="auth-story">
        <BrandLogo variant="light" height={26} />
        <div className="story-copy">
          <span className="overline">PRIVACY INVESTIGATION WORKSPACE</span>
          <h1>
            Make invisible data transfers <em>visible.</em>
          </h1>
          <p>
            TwinTrace runs controlled experiments with synthetic signup data and shows you the
            evidence — which destinations received what, and whether the flow was approved.
          </p>
          <ul className="story-points">
            <li>
              <span>01</span>
              <p>
                <strong>Isolated browser sessions</strong> that never submit real information
              </p>
            </li>
            <li>
              <span>02</span>
              <p>
                <strong>Four-run differential testing</strong> that changes one input at a time
              </p>
            </li>
            <li>
              <span>03</span>
              <p>
                <strong>Evidence-based findings</strong> you can expand and inspect
              </p>
            </li>
          </ul>
        </div>
        <p className="story-foot">YOUR DATA. YOUR PRIVACY. YOUR RIGHT.</p>
      </section>

      <section className="auth-side">
        <div className="auth-panel">
          <BrandLogo variant="dark" height={24} />
          <span className="overline">
            {mode === "login" ? "WELCOME BACK" : "GET STARTED"}
          </span>
          <h2>{mode === "login" ? "Sign in to TwinTrace" : "Create your workspace"}</h2>
          <p className="auth-sub">
            {mode === "login"
              ? "Continue to your private testing workspace."
              : "Your account keeps your projects private to you."}
          </p>
          <form onSubmit={submit} className="auth-form">
            <label className="field-label">
              Email address
              <input
                className="input input--paper"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
                required
              />
            </label>
            <label className="field-label">
              Password
              <input
                className="input input--paper"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder={mode === "login" ? "Your password" : "At least 10 characters"}
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                minLength={mode === "login" ? 1 : 10}
                maxLength={128}
                required
              />
            </label>
            {error && (
              <p className="form-error" role="alert">
                <IconAlertCircle size={15} />
                {error}
              </p>
            )}
            <PrimaryButton type="submit" busy={busy} busyLabel="Please wait…" paper full>
              {mode === "login" ? "Sign in" : "Create account"}
            </PrimaryButton>
          </form>
          <p className="switch-mode">
            {mode === "login" ? "New to TwinTrace?" : "Already have an account?"}{" "}
            <button type="button" onClick={switchMode}>
              {mode === "login" ? "Create account" : "Sign in"}
            </button>
          </p>
          <div className="security-note">
            <IconLock size={15} />
            <span>
              Passwords are hashed on the server. Sessions use HTTP-only cookies and expire after
              seven days.
            </span>
          </div>
        </div>
        <span className="auth-copyright">TWINTRACE · CONTROLLED PRIVACY TESTING</span>
      </section>
    </main>
  );
}
