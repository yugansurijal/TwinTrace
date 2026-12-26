import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api, SCENARIO_LABELS, formatDateTime } from "../api.js";
import { Spinner, ErrorBanner, StatusBadge, InfoBanner } from "../components/ui.jsx";

const KIND_LABELS = {
  observed_dependency: "Observed dependency",
  suspected_representation_match: "Suspected representation match",
  expected_protocol_randomness: "Expected protocol randomness",
  expected_protocol_behavior: "Expected protocol behavior",
  unexplained_variation: "Unexplained variation"
};

function destinationClass(label) {
  return { app: "badge-pass", protocol: "badge-pass", beacon: "badge-fail", unexpected: "badge-failed" }[label] ?? "badge-neutral";
}

export default function ExperimentResult() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [activeRun, setActiveRun] = useState("A1");

  useEffect(() => {
    api
      .experiment(id)
      .then(setData)
      .catch((err) => setError(err.message));
  }, [id]);

  if (error) return <ErrorBanner message={error} />;
  if (!data) return <Spinner />;

  const { experiment, project } = data;

  if (experiment.status !== "completed") {
    return (
      <div>
        <h1>Experiment {experiment.id.slice(0, 8)}…</h1>
        <p className="muted">Status: {experiment.status}. {experiment.error ?? ""}</p>
        {experiment.status === "running" || experiment.status === "queued" ? (
          <Link to={`/app/experiments/${id}/running`} className="btn btn-primary">Watch progress</Link>
        ) : (
          <Link to="/app/experiments" className="btn">Back to history</Link>
        )}
      </div>
    );
  }

  const run = experiment.runs.find((r) => r.label === activeRun) ?? experiment.runs[0];
  const violations = experiment.violations ?? [];
  const findings = experiment.findings ?? [];

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>
            Result: <StatusBadge result={experiment.result} status={experiment.status} />
          </h1>
          <p className="lead">{experiment.summary}</p>
          <p className="small muted">
            {SCENARIO_LABELS[experiment.scenario] ?? experiment.scenario} · variant{" "}
            <span className="badge badge-cyan">{experiment.variant}</span> · project{" "}
            <Link to={`/app/projects/${experiment.projectId}`}>{project?.name ?? "unknown"}</Link> ·
            finished {formatDateTime(experiment.finishedAt)}
          </p>
        </div>
        <div className="inline-actions">
          <a href={`/api/experiments/${id}/report.json`} className="btn">Download JSON</a>
          <a href={`/api/experiments/${id}/report.pdf`} className="btn btn-primary">Download PDF</a>
        </div>
      </div>

      <InfoBanner>
        {experiment.reason}
      </InfoBanner>

      <div className="card">
        <h2>Four-run comparison</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Run</th>
                <th>Synthetic inputs</th>
                <th>Status</th>
                <th>Requests</th>
                <th>Blocked</th>
              </tr>
            </thead>
            <tbody>
              {experiment.runs.map((r) => (
                <tr key={r.label} style={{ cursor: "pointer" }} onClick={() => setActiveRun(r.label)}>
                  <td><strong>{r.label}</strong>{activeRun === r.label ? " ◀" : ""}</td>
                  <td className="mono wrap-anywhere">{JSON.stringify(r.inputs)}</td>
                  <td>{r.status === "captured" ? "captured" : r.status}</td>
                  <td>{r.requests.length}</td>
                  <td>{r.requests.filter((request) => request.blocked).length}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="small muted" style={{ marginTop: 8 }}>
          A1/A2 share identical inputs to detect unexplained variation. B changes the primary input; C changes the secondary input. Click a run to inspect its timeline below.
        </p>
      </div>

      <div className="grid grid-sidebar" style={{ marginTop: 18 }}>
        <div className="card">
          <h2>Findings ({findings.length})</h2>
          {findings.length === 0 ? (
            <p className="muted small">No field-level differences were observed between runs.</p>
          ) : (
            findings.map((finding, index) => (
              <div key={index} className="card-tight" style={{ border: "1px solid var(--border)", borderRadius: 12, marginBottom: 10, padding: 14 }}>
                <div className="inline-actions" style={{ justifyContent: "space-between" }}>
                  <div className="inline-actions">
                    <strong>{KIND_LABELS[finding.kind] ?? finding.kind}</strong>
                    <span className="badge badge-neutral">{finding.flowType || "Browser flow"}</span>
                  </div>
                  <span className={`badge ${finding.approved ? "badge-pass" : finding.kind === "unexplained_variation" ? "badge-inconclusive" : "badge-fail"}`}>
                    {finding.approved ? "approved" : finding.kind === "unexplained_variation" ? "unattributed" : "not approved"}
                  </span>
                </div>
                <div className="small muted" style={{ marginTop: 4 }}>
                  {finding.influence} influences <span className="mono">{finding.destination}{finding.path}</span> · field{" "}
                  <span className="mono">{finding.field}</span> · method {finding.method} · seen comparing run{" "}
                  <strong>{finding.evidence?.comparedRun}</strong>
                  {finding.correlation ? <> · correlation: <strong>{finding.correlation}</strong></> : null}
                </div>
                <div className="finding-note">{finding.note}</div>
                <div className="evidence-box">
                  {`run ${finding.evidence?.comparedRun ?? "?"} · ${finding.method} ${finding.destination}${finding.path}`}
                  <br />
                  baseline (A1): {JSON.stringify(finding.evidence?.baselineValue)?.slice(0, 220)}
                  <br />
                  compared: {JSON.stringify(finding.evidence?.comparisonValue)?.slice(0, 220)}
                </div>
              </div>
            ))
          )}
        </div>

        <div>
          <div className="card">
            <h2>Destination breakdown</h2>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr><th>Destination</th><th>Class</th><th>Reqs</th></tr>
                </thead>
                <tbody>
                  {experiment.destinations.map((dest) => (
                    <tr key={dest.destination}>
                      <td className="mono">{dest.destination}</td>
                      <td><span className={`badge ${destinationClass(dest.label)}`}>{dest.description}</span></td>
                      <td>{dest.requestCount}{dest.blockedCount > 0 ? ` (${dest.blockedCount} blocked)` : ""}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="small muted" style={{ marginTop: 8 }}>
              All <code>.test</code> requests were fulfilled locally by the runner and never left this machine.
              Server-flow capture covers only our instrumented test server.
            </p>
          </div>

          <div className="card" style={{ marginTop: 18 }}>
            <h2>Violations ({violations.length})</h2>
            {violations.length === 0 ? (
              <p className="small muted">
                No unapproved input-dependent flow was observed in these runs. A PASS is limited to
                the four captured runs and does not mean the application is universally safe.
              </p>
            ) : (
              <ul className="small" style={{ paddingLeft: 18 }}>
                {violations.map((violation, index) => (
                  <li key={index} style={{ marginBottom: 8 }}>
                    <strong>{violation.influence}</strong>-dependent request reached{" "}
                    <span className="mono">{violation.destination}{violation.path}</span> (correlation: {violation.correlation})
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>

      <div className="card" style={{ marginTop: 18 }}>
        <h2>Request timeline — run {run?.label}</h2>
        <div className="inline-actions" style={{ marginBottom: 12 }}>
          {experiment.runs.map((r) => (
            <button
              key={r.label}
              className={`btn btn-sm${activeRun === r.label ? " btn-primary" : " btn-ghost"}`}
              onClick={() => setActiveRun(r.label)}
            >
              Run {r.label}
            </button>
          ))}
        </div>
        {run && (
          <div className="timeline">
            {run.requests.map((request) => {
              const cls = request.blocked ? "blocked" : request.destination.endsWith(".test") ? (request.destination === "analytics.test" || request.destination === "ads.test" ? "beacon" : "approved") : "approved";
              return (
                <div key={request.seq} className={`timeline-item ${cls}`}>
                  <span className="seq">#{request.seq}</span>
                  <div className="body">
                    <div className="method">{request.method} · {request.resourceType}{request.blocked ? " · BLOCKED" : request.fulfilledLocally ? " · fulfilled locally" : ""}</div>
                    <div className="url">{request.destination}{request.path}</div>
                    {request.body ? <div className="meta mono">body: {String(request.body).slice(0, 160)}</div> : null}
                    <div className="meta">
                      {Object.entries(request.query ?? {}).length > 0 && (
                        <span>query: {Object.entries(request.query).map(([k, v]) => `${k}=${String(v).slice(0, 24)}`).join(", ")}</span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="card" style={{ marginTop: 18 }}>
        <h2>Limitations and honest scope</h2>
        <ul className="small muted" style={{ paddingLeft: 20 }}>
          <li>This verdict applies only to the four runs captured in this experiment with these synthetic inputs.</li>
          <li>All destinations are reserved <code>.test</code> hostnames fulfilled locally — nothing contacted a real external service.</li>
          <li>Representation matching (Base64, hex, XOR+Base64, SHA-256) is supplemental evidence, not proof of arbitrary encryption detection.</li>
          <li>Protocol randomness (codes, tokens, challenges) is expected behavior, not a privacy violation.</li>
          <li>A PASS never certifies an application as safe; it documents what these runs observed.</li>
        </ul>
        <div className="inline-actions" style={{ marginTop: 14 }}>
          <Link to={`/app/projects/${experiment.projectId}/new-experiment`} className="btn">Run again</Link>
          <Link to="/app/experiments" className="btn btn-ghost">Experiment history</Link>
        </div>
      </div>
    </div>
  );
}
