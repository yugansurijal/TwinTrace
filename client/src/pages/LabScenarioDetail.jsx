import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api, formatDateTime } from "../api.js";
import { FlowDiagram } from "../components/FlowDiagram.jsx";
import { Spinner, ErrorBanner, WarnBanner, InfoBanner } from "../components/ui.jsx";

const VARIANT_NOTES = {
  leaky: "Leaky — encoded key input is beaconed to analytics.test.",
  fixed: "Fixed — approved destinations only.",
  noisy: "Noisy — a fresh random value is sent to ads.test every run."
};

export default function LabScenarioDetail() {
  const { scenarioId } = useParams();
  const navigate = useNavigate();
  const [scenario, setScenario] = useState(null);
  const [projects, setProjects] = useState(null);
  const [projectId, setProjectId] = useState("");
  const [variant, setVariant] = useState("leaky");
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    Promise.all([api.labScenario(scenarioId), api.projects()])
      .then(([scenarioData, projectsData]) => {
        setScenario(scenarioData.scenario);
        setProjects(projectsData.projects);
        if (projectsData.projects.length > 0) setProjectId(projectsData.projects[0].id);
      })
      .catch((err) => setError(err.message));
  }, [scenarioId]);

  async function handleRun(event) {
    event.preventDefault();
    if (!projectId) return;
    setBusy(true);
    setError(null);
    try {
      const data = await api.createExperiment({ projectId, scenario: scenarioId, variant });
      navigate(`/app/experiments/${data.experiment.id}/running`);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  if (error && !scenario) return <ErrorBanner message={error} />;
  if (!scenario) return <Spinner />;

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>{scenario.label}</h1>
          <p className="lead">{scenario.description}</p>
        </div>
        <Link to="/app/lab" className="btn btn-ghost">Back to the Lab</Link>
      </div>

      <ErrorBanner message={error} />

      {scenario.supported ? (
        <InfoBanner>
          This scenario is supported in this deployment. {scenario.supportNote ?? ""}
        </InfoBanner>
      ) : (
        <WarnBanner>
          This scenario is <b>NOT SUPPORTED</b> here: {scenario.supportNote ?? "no local implementation available"}. Experiments cannot run and will never be falsely marked as passed.
        </WarnBanner>
      )}

      <div className="card">
        <h2>How the flow works</h2>
        <FlowDiagram flow={scenario.flow} />
        <ol className="small muted" style={{ paddingLeft: 20, marginTop: 14 }}>
          {scenario.howItWorks.map((step, index) => (
            <li key={index} style={{ marginBottom: 4 }}>{step}</li>
          ))}
        </ol>
      </div>

      <div className="grid grid-2" style={{ marginTop: 18 }}>
        <div className="card">
          <h2>Involved local components</h2>
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Component</th><th>Role</th></tr>
              </thead>
              <tbody>
                {scenario.components.map((component) => (
                  <tr key={component.name}>
                    <td>{component.name}</td>
                    <td className="small muted">{component.role}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card">
          <h2>Synthetic inputs</h2>
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Input</th><th>Example value</th><th>Changed in</th></tr>
              </thead>
              <tbody>
                {scenario.syntheticInputs.map((input) => (
                  <tr key={input.key}>
                    <td>{input.label}</td>
                    <td className="mono">{input.example}</td>
                    <td>run {input.changedInRun}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <h3 style={{ marginTop: 16 }}>Destination policy</h3>
          <div className="chips">
            {Object.entries(scenario.approvedDestinations).map(([input, destinations]) => (
              <span key={input} className="badge badge-pass">
                {input} → {destinations.join(", ") || "app only"}
              </span>
            ))}
            {scenario.unapprovedDestinations.map((dest) => (
              <span key={dest} className="badge badge-fail">{dest}</span>
            ))}
          </div>
          <p className="small muted" style={{ marginTop: 12 }}>{scenario.protocolFieldsNote}</p>
        </div>
      </div>

      <div className="card" style={{ marginTop: 18 }}>
        <h2>Run this scenario</h2>
        {scenario.supported && (
          <>
            {projects?.length === 0 && (
              <WarnBanner>
                You need a project before running an experiment.{" "}
                <Link to="/app/projects">Create one first</Link>.
              </WarnBanner>
            )}
            <form onSubmit={handleRun} className="inline-actions" style={{ alignItems: "flex-end" }}>
              <div className="field" style={{ marginBottom: 0, minWidth: 220 }}>
                <label htmlFor="project">Project</label>
                <select id="project" value={projectId} onChange={(event) => setProjectId(event.target.value)} required>
                  {(projects ?? []).map((project) => (
                    <option key={project.id} value={project.id}>{project.name}</option>
                  ))}
                </select>
              </div>
              <div className="field" style={{ marginBottom: 0, minWidth: 200 }}>
                <label htmlFor="variant">Variant</label>
                <select id="variant" value={variant} onChange={(event) => setVariant(event.target.value)}>
                  {Object.entries(VARIANT_NOTES).map(([id, note]) => (
                    <option key={id} value={id}>{note}</option>
                  ))}
                </select>
              </div>
              <button type="submit" className="btn btn-primary" disabled={busy || !projectId}>
                {busy ? "Starting…" : "Run experiment"}
              </button>
            </form>
            <p className="small muted" style={{ marginTop: 10 }}>
              Variant notes: {scenario.variantNotes[variant]}
            </p>
          </>
        )}
        <p className="small muted" style={{ marginTop: 8 }}>
          Previous runs for this scenario appear in <Link to={`/app/experiments?scenario=${scenarioId}`}>experiment history</Link>.
        </p>
      </div>

      <div className="card" style={{ marginTop: 18 }}>
        <h2>Run plan</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Run</th><th>Synthetic inputs</th></tr>
            </thead>
            <tbody>
              {scenario.runPlan.map((run) => (
                <tr key={run.label}>
                  <td><strong>{run.label}</strong></td>
                  <td className="mono wrap-anywhere">{JSON.stringify(run.inputs)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card" style={{ marginTop: 18 }}>
        <h2>Limitations of this scenario</h2>
        <ul className="small muted" style={{ paddingLeft: 20 }}>
          {scenario.limitations.map((limitation, index) => (
            <li key={index} style={{ marginBottom: 6 }}>{limitation}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
