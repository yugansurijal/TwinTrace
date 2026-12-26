import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api, SCENARIO_LABELS, formatDateTime } from "../api.js";
import { Spinner, ErrorBanner, StatusBadge, EmptyState } from "../components/ui.jsx";

export default function History() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [experiments, setExperiments] = useState(null);
  const [error, setError] = useState(null);
  const [projects, setProjects] = useState([]);

  const filters = {
    projectId: searchParams.get("projectId") ?? "",
    scenario: searchParams.get("scenario") ?? "",
    result: searchParams.get("result") ?? ""
  };

  useEffect(() => {
    api.projects().then((data) => setProjects(data.projects)).catch(() => {});
  }, []);

  useEffect(() => {
    setExperiments(null);
    api
      .experiments({
        projectId: filters.projectId || undefined,
        scenario: filters.scenario || undefined,
        result: filters.result || undefined
      })
      .then((data) => setExperiments(data.experiments))
      .catch((err) => setError(err.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  function setFilter(key, value) {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    setSearchParams(next);
  }

  if (error) return <ErrorBanner message={error} />;

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Experiment history</h1>
          <p className="lead">Every experiment you have run, with its verdict and full evidence.</p>
        </div>
      </div>

      <div className="card card-tight" style={{ marginBottom: 18 }} data-tour="history-list">
        <div className="inline-actions">
          <div className="field" style={{ marginBottom: 0, minWidth: 200 }}>
            <label htmlFor="f-project">Project</label>
            <select id="f-project" value={filters.projectId} onChange={(event) => setFilter("projectId", event.target.value)}>
              <option value="">All projects</option>
              {projects.map((project) => (
                <option key={project.id} value={project.id}>{project.name}</option>
              ))}
            </select>
          </div>
          <div className="field" style={{ marginBottom: 0, minWidth: 200 }}>
            <label htmlFor="f-scenario">Scenario</label>
            <select id="f-scenario" value={filters.scenario} onChange={(event) => setFilter("scenario", event.target.value)}>
              <option value="">All scenarios</option>
              {Object.entries(SCENARIO_LABELS).map(([id, label]) => (
                <option key={id} value={id}>{label}</option>
              ))}
            </select>
          </div>
          <div className="field" style={{ marginBottom: 0, minWidth: 180 }}>
            <label htmlFor="f-result">Verdict</label>
            <select id="f-result" value={filters.result} onChange={(event) => setFilter("result", event.target.value)}>
              <option value="">All verdicts</option>
              <option value="PASS">PASS</option>
              <option value="FAIL">FAIL</option>
              <option value="CANNOT DECIDE">CANNOT DECIDE</option>
            </select>
          </div>
        </div>
      </div>

      {experiments === null ? (
        <Spinner />
      ) : experiments.length === 0 ? (
        <EmptyState title="No experiments match">
          Adjust the filters, or run a new experiment from a project or the Authentication Lab.
        </EmptyState>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Experiment</th>
                <th>Scenario</th>
                <th>Variant</th>
                <th>Verdict</th>
                <th>Created</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {experiments.map((experiment) => (
                <tr key={experiment.id}>
                  <td className="mono small">{experiment.id.slice(0, 8)}…</td>
                  <td>{SCENARIO_LABELS[experiment.scenario] ?? experiment.scenario}</td>
                  <td><span className="badge badge-cyan">{experiment.variant}</span></td>
                  <td><StatusBadge result={experiment.result} status={experiment.status} /></td>
                  <td className="small muted">{formatDateTime(experiment.createdAt)}</td>
                  <td>
                    <Link
                      to={experiment.status === "completed" ? `/app/experiments/${experiment.id}` : `/app/experiments/${experiment.id}/running`}
                      className="btn btn-ghost btn-sm"
                    >
                      {experiment.status === "completed" ? "Result" : "Open"}
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
