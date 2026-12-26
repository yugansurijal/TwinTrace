import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api.js";
import { parseGoogleAuthUrl } from "../lib/oauthInspector.js";
import { Spinner, ErrorBanner, WarnBanner } from "../components/ui.jsx";

const EXAMPLE_OAUTH_URL =
  "https://accounts.google.com/o/oauth2/v2/auth?client_id=example-app.apps.googleusercontent.com&redirect_uri=https%3A%2F%2Fapp.example.test%2Foauth%2Fcallback&response_type=code&scope=openid%20email%20profile%20https%3A%2F%2Fwww.googleapis.com%2Fauth%2Fdrive.readonly";

export default function AuthLab() {
  const [scenarios, setScenarios] = useState(null);
  const [error, setError] = useState(null);
  const [authUrl, setAuthUrl] = useState("");

  useEffect(() => {
    api
      .labScenarios()
      .then((data) => setScenarios(data.scenarios))
      .catch((err) => setError(err.message));
  }, []);

  if (error) return <ErrorBanner message={error} />;
  if (!scenarios) return <Spinner />;

  const inspection = parseGoogleAuthUrl(authUrl);

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Authentication Lab</h1>
          <p className="lead">
            Controlled laboratories for the authentication mechanisms that matter. Each scenario
            runs real browser ceremonies against locally simulated components, then applies the
            same four-run differential methodology.
          </p>
        </div>
      </div>

      <WarnBanner>
        Every provider in this lab is a local simulation. There is <b>SIMULATED OAUTH PROVIDER None
        NOT GOOGLE</b>, a simulated corporate IdP, and a test-only inbox instead of real email or
        SMS delivery. No real credentials, tokens or messages are ever requested or sent.
      </WarnBanner>

      <div className="card" style={{ marginBottom: 24 }} data-tour="permission-inspector">
        <div className="inline-actions" style={{ justifyContent: "space-between", marginBottom: 8 }}>
          <div>
            <h2 style={{ margin: 0 }}>Permission Inspector</h2>
            <p className="small muted" style={{ marginTop: 4 }}>
              Paste a Google authorization URL to inspect requested scopes and redirect address.
              Parsed locally in your browser without opening or storing the URL.
            </p>
          </div>
          <div className="inline-actions">
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setAuthUrl(EXAMPLE_OAUTH_URL)}
            >
              Load example
            </button>
            {authUrl && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setAuthUrl("")}
              >
                Clear
              </button>
            )}
          </div>
        </div>

        <div className="field" style={{ marginBottom: 12 }}>
          <label htmlFor="oauth-inspector-url">Authorization URL</label>
          <input
            id="oauth-inspector-url"
            type="url"
            value={authUrl}
            onChange={(e) => setAuthUrl(e.target.value)}
            placeholder="https://accounts.google.com/o/oauth2/v2/auth?..."
            autoComplete="off"
          />
        </div>

        {inspection.error && <p className="form-error">{inspection.error}</p>}

        {inspection.result && (
          <div style={{ marginTop: 14 }}>
            <div className="kv-grid" style={{ marginBottom: 14 }}>
              <div className="k">Redirect address</div>
              <div className="v mono">{inspection.result.redirectUri}</div>
              <div className="k">Client ID</div>
              <div className="v mono">{inspection.result.clientId}</div>
            </div>

            {inspection.result.scopes.length === 0 ? (
              <p className="small muted">No scopes found in this URL.</p>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Scope</th>
                      <th>In simple words</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {inspection.result.scopes.map((item) => (
                      <tr key={item.scope}>
                        <td className="mono wrap-anywhere">{item.scope}</td>
                        <td>{item.description}</td>
                        <td>
                          {item.status === "Standard" ? (
                            <span className="badge badge-pass">Standard</span>
                          ) : item.status === "Review needed" ? (
                            <span className="badge badge-inconclusive">Review needed</span>
                          ) : (
                            <span className="badge badge-neutral">Unknown</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="grid grid-2" data-tour="lab-scenarios">
        {scenarios.map((scenario) => (
          <div className="card" key={scenario.id}>
            <div className="inline-actions" style={{ justifyContent: "space-between", marginBottom: 8 }}>
              <h2 style={{ margin: 0 }}>{scenario.label}</h2>
              {scenario.supported ? (
                <span className="badge badge-cyan">Supported</span>
              ) : (
                <span className="badge badge-failed">NOT SUPPORTED</span>
              )}
            </div>
            <p className="small muted">{scenario.description}</p>
            <div className="chips" style={{ margin: "10px 0" }}>
              {Object.keys(scenario.approvedDestinations).map((input) => (
                <span key={input} className="badge badge-neutral">{input} → approved</span>
              ))}
              {scenario.unapprovedDestinations.map((dest) => (
                <span key={dest} className="badge badge-fail">{dest} unapproved</span>
              ))}
            </div>
            <div className="inline-actions">
              <Link to={`/app/lab/${scenario.id}`} className="btn btn-ghost btn-sm">Scenario details</Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
