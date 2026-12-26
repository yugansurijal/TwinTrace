import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, SCENARIO_LABELS, formatDateTime } from "../api.js";
import { DonutChart, BarList, Spinner, EmptyState, StatusBadge } from "../components/ui.jsx";

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState(null);
  const [projects, setProjects] = useState([]);

  useEffect(() => {
    Promise.all([api.stats(), api.projects()])
      .then(([statsData, projectsData]) => {
        setStats(statsData);
        setProjects(projectsData.projects);
      })
      .catch((err) => setError(err.message));
  }, []);

  if (error) return <div className="banner banner-error">{error}</div>;
  if (!stats) return <Spinner />;

  const hasProjects = projects.length > 0;
  const hasExperiments = stats.experiments > 0;

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Dashboard</h1>
          <p className="lead">
            Overview of your projects and differential experiments. Every number here comes from
            experiments you actually ran.
          </p>
        </div>
        <div className="inline-actions">
          {hasProjects && (
            <Link to={`/app/projects/${projects[0].id}/new-experiment`} className="btn btn-primary">
              New experiment
            </Link>
          )}
          <Link to="/app/projects" className="btn">Manage projects</Link>
        </div>
      </div>

      <div className="grid grid-4" data-tour="dashboard-stats">
        <div className="stat-card accent-cyan">
          <div className="label">Projects</div>
          <div className="value">{stats.projects}</div>
        </div>
        <div className="stat-card accent-cyan">
          <div className="label">Completed experiments</div>
          <div className="value">{stats.experiments}</div>
        </div>
        <div className="stat-card accent-green">
          <div className="label">Passed</div>
          <div className="value">{stats.byResult.PASS}</div>
          <div className="hint">No unapproved dependency observed</div>
        </div>
        <div className="stat-card accent-red">
          <div className="label">Failed</div>
          <div className="value">{stats.byResult.FAIL}</div>
          <div className="hint">Unapproved flow captured</div>
        </div>
      </div>

      <div className="card" style={{ marginTop: 18 }} data-tour="verdict-chart">
        <h2>Verdict distribution</h2>
        {hasExperiments ? (
          <DonutChart byResult={stats.byResult} />
        ) : (
          <p className="muted">Run your first experiment to see the distribution of PASS / FAIL / CANNOT DECIDE verdicts.</p>
        )}
        {hasExperiments && stats.byResult["CANNOT DECIDE"] > 0 && (
          <p className="small muted" style={{ marginTop: 10 }}>
            CANNOT DECIDE verdicts: {stats.byResult["CANNOT DECIDE"]}: inconclusive evidence is reported honestly instead of guessed.
          </p>
        )}
      </div>

      <div className="grid grid-sidebar" style={{ marginTop: 18 }}>
        <div className="card" data-tour="recent-activity">
          <h2>Recent experiment activity</h2>
          {stats.recent.length === 0 ? (
            <EmptyState
              title="No experiments yet"
              action={
                hasProjects && (
                  <Link to={`/app/projects/${projects[0].id}/new-experiment`} className="btn btn-primary">
                    Run a new experiment
                  </Link>
                )
              }
            >
              Create a project, then run a controlled experiment against the built-in signup demo
              or any Authentication Lab scenario.
            </EmptyState>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Scenario</th>
                    <th>Variant</th>
                    <th>Status</th>
                    <th>Created</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {stats.recent.map((experiment) => (
                    <tr key={experiment.id}>
                      <td>{SCENARIO_LABELS[experiment.scenario] ?? experiment.scenario}</td>
                      <td><span className="badge badge-cyan">{experiment.variant}</span></td>
                      <td><StatusBadge result={experiment.result} status={experiment.status} /></td>
                      <td className="small muted">{formatDateTime(experiment.createdAt)}</td>
                      <td>
                        <Link
                          to={experiment.status === "completed" ? `/app/experiments/${experiment.id}` : `/app/experiments/${experiment.id}/running`}
                          className="btn btn-ghost btn-sm"
                        >
                          {experiment.status === "completed" ? "View result" : "Open"}
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div>
          <div className="card">
            <h2>Scenario breakdown</h2>
            {stats.scenarioBreakdown.length === 0 ? (
              <p className="muted small">No completed experiments yet.</p>
            ) : (
              <BarList
                items={stats.scenarioBreakdown}
                formatLabel={(item) =>
                  `${(SCENARIO_LABELS[item.scenario] ?? item.scenario).split(" (")[0]} · ${item.variant}`
                }
              />
            )}
          </div>
          <div className="card" style={{ marginTop: 18 }} data-tour="verdict-chart">
            <h2>Authentication Lab</h2>
            <p className="small muted">
              Explore how password login, OAuth, magic links, OTP codes, passkeys and enterprise
              SSO differ in the network traffic they produce.
            </p>
            <Link to="/app/lab" className="btn btn-primary btn-sm">Open the Lab</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
