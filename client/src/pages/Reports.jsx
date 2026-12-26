import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, SCENARIO_LABELS, formatDateTime } from "../api.js";
import { Spinner, ErrorBanner, StatusBadge, EmptyState } from "../components/ui.jsx";

export default function Reports() {
  const [experiments, setExperiments] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    api
      .experiments()
      .then((data) => setExperiments(data.experiments.filter((experiment) => experiment.status === "completed")))
      .catch((err) => setError(err.message));
  }, []);

  if (error) return <ErrorBanner message={error} />;
  if (!experiments) return <Spinner />;

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Reports</h1>
          <p className="lead">
            Download structured JSON evidence or a branded PDF report for any completed
            experiment. Reports contain only data captured during the experiment.
          </p>
        </div>
      </div>

      {experiments.length === 0 ? (
        <div data-tour="reports-list">
          <EmptyState title="No completed experiments to report">
            Complete an experiment first, its JSON and PDF reports will appear here.
          </EmptyState>
        </div>
      ) : (
        <div className="table-wrap" data-tour="reports-list">
          <table>
            <thead>
              <tr>
                <th>Experiment</th>
                <th>Scenario</th>
                <th>Variant</th>
                <th>Verdict</th>
                <th>Finished</th>
                <th>Downloads</th>
              </tr>
            </thead>
            <tbody>
              {experiments.map((experiment) => (
                <tr key={experiment.id}>
                  <td className="mono small">
                    <Link to={`/app/experiments/${experiment.id}`}>{experiment.id.slice(0, 8)}…</Link>
                  </td>
                  <td>{SCENARIO_LABELS[experiment.scenario] ?? experiment.scenario}</td>
                  <td><span className="badge badge-cyan">{experiment.variant}</span></td>
                  <td><StatusBadge result={experiment.result} status={experiment.status} /></td>
                  <td className="small muted">{formatDateTime(experiment.finishedAt)}</td>
                  <td>
                    <div className="inline-actions">
                      <a href={`/api/experiments/${experiment.id}/report.json`} className="btn btn-sm">JSON</a>
                      <a href={`/api/experiments/${experiment.id}/report.pdf`} className="btn btn-sm btn-primary">PDF</a>
                    </div>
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
