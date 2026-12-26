export default function WelcomeDialog({ onStart, onStartQuickDemo, onSkip }) {
  return (
    <div className="onboarding-backdrop" role="dialog" aria-modal="true" aria-labelledby="welcome-title">
      <div className="onboarding-dialog card">
        <span className="badge badge-cyan">Welcome to TwinTrace</span>
        <h2 id="welcome-title" style={{ marginTop: 12 }}>
          See where your personal data really goes
        </h2>
        <p className="muted" style={{ marginBottom: 16 }}>
          TwinTrace tests signup forms using fake details 4 times in a row to spot if an app
          secretly shares your email or phone number.
        </p>
        <ul className="onboarding-list">
          <li>
            <strong>4-Run Check:</strong> compares 4 safe test runs to catch hidden or scrambled
            data leaks.
          </li>
          <li>
            <strong>Login Link Checker:</strong> reads Google login links in your browser to explain
            what permissions an app wants.
          </li>
          <li>
            <strong>Easy Reports:</strong> lets you download clear PDF and JSON proof of what happened.
          </li>
        </ul>
        <div className="onboarding-actions">
          <button type="button" className="btn btn-primary" onClick={onStart}>
            Start Tour
          </button>
          <button type="button" className="btn btn-soft" onClick={onStartQuickDemo}>
            5-Minute Demo Guide
          </button>
          <button type="button" className="btn btn-ghost" onClick={onSkip}>
            Skip for Now
          </button>
        </div>
      </div>
    </div>
  );
}
