import { Link } from "react-router-dom";

export default function Landing() {
  return (
    <div>
      <div className="landing-nav-wrap">
        <nav className="landing-nav">
          <Link to="/" className="brand">
            <img src="/twintrace-logo.png" alt="TwinTrace" style={{ width: "auto", height: 38, borderRadius: 0 }} />
          </Link>
          <div className="links">
            <Link to="/login" className="btn btn-soft btn-sm">Sign in</Link>
            <Link to="/register" className="btn btn-primary btn-sm">Get started</Link>
          </div>
        </nav>
      </div>

      <section className="hero">
        <div className="eyebrow">Privacy-flow auditing · Differential testing</div>
        <h1>Know exactly where your data goes when you <span className="hand-accent">sign in.</span></h1>
        <p className="sub">
          TwinTrace runs controlled experiments against built-in test applications and shows,
          with request-level evidence, which input influenced which network destination -
          including values hidden behind encodings.
        </p>
        <div className="cta">
          <Link to="/register" className="btn btn-primary btn-lg">Create an account</Link>
          <Link to="/login" className="btn btn-lg">Sign in</Link>
        </div>
      </section>

      <section className="landing-section">
        <h2>How differential testing works</h2>
        <p className="section-lead">
          Instead of reading source code and hoping, TwinTrace changes one synthetic input at a
          time and watches the network. If a request changes when the email changes, that request
          depends on the email - wherever it goes.
        </p>
        <div className="grid grid-4">
          <div className="feature-card">
            <h3>Run A1 · baseline</h3>
            <p>Original synthetic email and phone. Records the application's starting behavior.</p>
          </div>
          <div className="feature-card">
            <h3>Run A2 · repeat</h3>
            <p>Identical inputs again. Unexplained differences expose randomness or noise before any attribution.</p>
          </div>
          <div className="feature-card">
            <h3>Run B · change email</h3>
            <p>Only the email changes. Differences isolate email-dependent requests and their destinations.</p>
          </div>
          <div className="feature-card">
            <h3>Run C · change phone</h3>
            <p>Only the phone changes. Same isolation for phone-dependent behavior.</p>
          </div>
        </div>
      </section>

      <section className="landing-section">
        <h2>Every verdict is backed by captured requests</h2>
        <p className="section-lead">
          TwinTrace never guesses. Every finding links to the exact request, field and run that
          produced it - and expected protocol randomness (OAuth codes, tokens, challenges) is
          reported as such, never as a violation.
        </p>
        <div className="grid grid-3">
          <div className="feature-card">
            <h3><span className="badge badge-pass">PASS</span></h3>
            <p>No unapproved input-to-destination dependency was observed in the tested runs. Never a claim of universal safety.</p>
          </div>
          <div className="feature-card">
            <h3><span className="badge badge-fail">FAIL</span></h3>
            <p>An input-dependent flow reached an unapproved destination, with the encoding or direct match shown as evidence.</p>
          </div>
          <div className="feature-card">
            <h3><span className="badge badge-inconclusive">CANNOT DECIDE</span></h3>
            <p>Baseline runs disagreed, evidence was insufficient, or unexplained variation appeared. Honest inconclusiveness instead of false confidence.</p>
          </div>
        </div>
      </section>

      <section className="landing-section">
        <h2>An Authentication Lab for every sign-in mechanism</h2>
        <p className="section-lead">
          Password forms, OAuth 2.0 with PKCE against a simulated provider, magic links, email
          and SMS OTP, passkeys with a virtual authenticator, and enterprise SSO - each one is a
          controlled laboratory experiment with its own flow diagram, synthetic inputs and
          limitations.
        </p>
        <div className="grid grid-3">
          <div className="feature-card">
            <h3>Simulated OAuth, honestly labeled</h3>
            <p>
              The identity provider is a local simulation: <b>SIMULATED OAUTH PROVIDER — NOT
              GOOGLE</b>. Real authorization-code flow, state validation and PKCE; zero contact
              with real providers.
            </p>
          </div>
          <div className="feature-card">
            <h3>Magic links and OTP without real delivery</h3>
            <p>Deliveries land in a local test-only inbox. No email or SMS ever leaves the machine.</p>
          </div>
          <div className="feature-card">
            <h3>Passkeys via virtual authenticator</h3>
            <p>Real WebAuthn ceremonies against Chromium's CDP virtual authenticator. Private keys stay inside the authenticator.</p>
          </div>
        </div>
      </section>

      <section className="landing-section">
        <h2>Strictly controlled by design</h2>
        <div className="grid grid-2">
          <div className="feature-card">
            <h3>No arbitrary scanning</h3>
            <p>TwinTrace only executes built-in fixture applications. You cannot point it at arbitrary external websites, and unexpected destinations are blocked at the browser level.</p>
          </div>
          <div className="feature-card">
            <h3>Synthetic data only</h3>
            <p>Every experiment uses generated test values on reserved <code>.test</code> hostnames, fulfilled locally by the runner. Nothing external is ever contacted.</p>
          </div>
        </div>
      </section>

      <footer className="landing-footer">
        <span>TwinTrace — because what happens to your data should never be a secret.</span>
        <span>Defensive security and privacy education use only.</span>
      </footer>
    </div>
  );
}
