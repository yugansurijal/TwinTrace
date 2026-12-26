import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api.js";
import { Spinner, ErrorBanner, WarnBanner } from "../components/ui.jsx";

export default function AuthLab() {
  const [scenarios, setScenarios] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    api
      .labScenarios()
      .then((data) => setScenarios(data.scenarios))
      .catch((err) => setError(err.message));
  }, []);

  if (error) return <ErrorBanner message={error} />;
  if (!scenarios) return <Spinner />;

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
        Every provider in this lab is a local simulation. There is <b>SIMULATED OAUTH PROVIDER —
        NOT GOOGLE</b>, a simulated corporate IdP, and a test-only inbox instead of real email or
        SMS delivery. No real credentials, tokens or messages are ever requested or sent.
      </WarnBanner>

      <div className="grid grid-2">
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
