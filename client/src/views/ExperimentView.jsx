import { useState } from "react";
import { api } from "../api.js";
import PageHeader from "../components/PageHeader.jsx";
import ExperimentSelector from "../components/ExperimentSelector.jsx";
import ExperimentRunStep from "../components/ExperimentRunStep.jsx";
import ExperimentResults from "../components/ExperimentResults.jsx";
import DataFlowDiagram from "../components/DataFlowDiagram.jsx";
import PrimaryButton from "../components/PrimaryButton.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import { RUN_NAMES, statusTone } from "../lib/results.js";
import {
  IconArrowLeft,
  IconAlertTriangle,
  IconExternal,
  IconLoader
} from "../components/Icons.jsx";

export default function ExperimentView({ project, onBack }) {
  const [version, setVersion] = useState("leaky");
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function run() {
    if (busy) return; // guard against duplicate submissions
    setBusy(true);
    setError("");
    setResult(null);
    try {
      const data = await api("/compare", {
        method: "POST",
        body: JSON.stringify({ version })
      });
      setResult(data);
    } catch (problem) {
      setError(problem.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page page--narrow">
      <button type="button" className="back-link" onClick={onBack}>
        <IconArrowLeft size={14} />
        Back to workspace
      </button>

      <PageHeader
        overline="CONTROLLED EXPERIMENT"
        title="Signup Flow Privacy Test"
        intro="Investigate how synthetic signup information travels through a controlled application."
      >
        <div className="header-badges" style={{ display: "flex", gap: 8, marginTop: 14 }}>
          <StatusBadge tone="good">CONTROLLED ENVIRONMENT</StatusBadge>
          {project && (
            <StatusBadge>
              PROJECT: {project.name.length > 24 ? `${project.name.slice(0, 23)}…` : project.name}
            </StatusBadge>
          )}
        </div>
      </PageHeader>

      <ExperimentSelector version={version} onChange={setVersion} disabled={busy} />

      <DataFlowDiagram result={result} />

      <div className="section-heading" style={{ marginTop: 34 }}>
        <div>
          <h2>The four-run test</h2>
          <p>Each experiment runs four isolated sessions. Changing one input at a time reveals which destinations depend on it.</p>
        </div>
      </div>
      <div className="run-grid">
        {RUN_NAMES.map((name) => (
          <ExperimentRunStep key={name} name={name} result={result} busy={busy} />
        ))}
      </div>

      <div className="card execution-panel">
        <div className="execution-row">
          <div className="execution-note" style={{ marginTop: 0 }}>
            <strong>No real signup is submitted.</strong> The sessions only interact with the
            controlled demo; results appear when all four runs finish.
          </div>
          <PrimaryButton onClick={run} busy={busy} busyLabel="Running isolated sessions…">
            {busy ? "Running isolated sessions…" : "Run privacy experiment"}
          </PrimaryButton>
        </div>
        {busy && (
          <div className="execution-note" style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
            <IconLoader size={14} style={{ flexShrink: 0, animation: "spin 1.2s linear infinite" }} />
            <span>
              Four isolated browser sessions are visiting the demo application with the{" "}
              <strong>{version}</strong> variant. This usually takes a few seconds — live progress
              is not reported, so please wait.
            </span>
          </div>
        )}
        {error && (
          <p className="form-error" role="alert" style={{ marginTop: 14 }}>
            <IconAlertTriangle size={15} />
            {error}
          </p>
        )}
      </div>

      {result && statusTone(result.status) && <ExperimentResults result={result} />}

      <p className="findings-note" style={{ marginTop: 26 }}>
        All destinations in this demo use reserved .test hostnames and are intercepted locally by
        the test runner. Want to see the application under test?{" "}
        <a href="/" target="_blank" rel="noreferrer">
          Open the controlled demo application
          <IconExternal size={12} style={{ marginLeft: 4, verticalAlign: "-2px" }} />
        </a>
      </p>
    </div>
  );
}
