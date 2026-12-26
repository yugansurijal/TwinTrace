export default function WelcomeDialog({ onStart, onStartJudgeDemo, onSkip }) {
  return (
    <div className="onboarding-backdrop" role="dialog" aria-modal="true" aria-labelledby="welcome-title">
      <div className="onboarding-dialog card">
        <span className="badge badge-cyan">Welcome to TwinTrace</span>
        <h2 id="welcome-title" style={{ marginTop: 12 }}>
          Audit where your data goes with four-run testing
        </h2>
        <p className="muted" style={{ marginBottom: 16 }}>
          TwinTrace runs isolated browser and instrumented server sessions using synthetic data to
          reveal hidden or encoded data sharing.
        </p>
        <ul className="onboarding-list">
          <li>
            <strong>Four-run differential engine</strong> compares baseline and changed-input runs to
            isolate leaks.
          </li>
          <li>
            <strong>Authentication Lab &amp; Permission Inspector</strong> tests simulated auth flows
            and inspects Google OAuth URLs locally.
          </li>
          <li>
            <strong>Audit Reports</strong> exports verifiable JSON evidence and PDF summaries.
          </li>
        </ul>
        <div className="onboarding-actions">
          <button type="button" className="btn btn-primary" onClick={onStart}>
            Start Tour
          </button>
          <button type="button" className="btn btn-soft" onClick={onStartJudgeDemo}>
            Judge Demo Guide
          </button>
          <button type="button" className="btn btn-ghost" onClick={onSkip}>
            Skip for Now
          </button>
        </div>
      </div>
    </div>
  );
}
