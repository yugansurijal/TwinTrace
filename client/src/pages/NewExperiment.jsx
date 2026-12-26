import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../api.js";
import { Spinner, ErrorBanner, InfoBanner } from "../components/ui.jsx";

const VARIANTS = [
  {
    id: "leaky",
    title: "Leaky",
    desc: "The app additionally sends an encoded copy of the key input to analytics.test. Demonstrates a real privacy violation."
  },
  {
    id: "fixed",
    title: "Fixed",
    desc: "The app only talks to approved destinations. Expected verdict: PASS (computed, not hardcoded)."
  },
  {
    id: "noisy",
    title: "Noisy",
    desc: "The app also sends a fresh cryptographic random value to ads.test every run. Expected verdict: CANNOT DECIDE."
  }
];

export default function NewExperiment() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [scenarios, setScenarios] = useState(null);
  const [scenario, setScenario] = useState("signup");
  const [variant, setVariant] = useState("leaky");
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api
      .labScenarios()
      .then((data) => setScenarios(data.scenarios))
      .catch((err) => setError(err.message));
  }, []);

  async function handleRun(event) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const data = await api.createExperiment({ projectId: id, scenario, variant });
      navigate(`/app/experiments/${data.experiment.id}/running`);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  if (!scenarios && !error) return <Spinner />;

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>New experiment</h1>
          <p className="lead">
            Four isolated browser runs will be executed against the built-in controlled fixture.
            Nothing external is contacted; every <code>.test</code> destination is fulfilled
            locally.
          </p>
        </div>
        <Link to={`/app/projects/${id}`} className="btn btn-ghost">Back to project</Link>
      </div>

      <ErrorBanner message={error} />

      <form onSubmit={handleRun}>
        <div className="card">
          <h2>1. Choose the authentication scenario</h2>
          <div className="grid grid-3">
            {(scenarios ?? []).filter((s) => s.supported).map((s) => (
              <label
                key={s.id}
                className={`radio-card${scenario === s.id ? " selected" : ""}`}
                style={{ cursor: "pointer" }}
              >
                <input
                  type="radio"
                  name="scenario"
                  value={s.id}
                  checked={scenario === s.id}
                  onChange={() => setScenario(s.id)}
                  style={{ display: "none" }}
                />
                <span className="title">{s.label}</span>
                <span className="desc">{s.short}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="card">
          <h2>2. Choose the app variant</h2>
          <div className="grid grid-3">
            {VARIANTS.map((v) => (
              <label
                key={v.id}
                className={`radio-card${variant === v.id ? " selected" : ""}`}
                style={{ cursor: "pointer" }}
              >
                <input
                  type="radio"
                  name="variant"
                  value={v.id}
                  checked={variant === v.id}
                  onChange={() => setVariant(v.id)}
                  style={{ display: "none" }}
                />
                <span className="title">{v.title}</span>
                <span className="desc">{v.desc}</span>
              </label>
            ))}
          </div>
        </div>

        <InfoBanner>
          Runs A1/A2 use identical inputs (repeatability baseline), run B changes the primary
          synthetic input, run C changes the secondary input. Each run uses a fresh browser
          context and typically finishes in a few seconds.
        </InfoBanner>

        <button type="submit" className="btn btn-primary btn-lg" disabled={busy}>
          {busy ? "Starting…" : "Run four-run experiment"}
        </button>
      </form>
    </div>
  );
}
