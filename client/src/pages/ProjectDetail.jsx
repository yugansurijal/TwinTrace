import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api, SCENARIO_LABELS, formatDateTime } from "../api.js";
import { Spinner, ErrorBanner, StatusBadge, EmptyState, WarnBanner } from "../components/ui.jsx";

export default function ProjectDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);

  async function load() {
    try {
      const result = await api.project(id);
      setData(result);
      setName(result.project.name);
      setDescription(result.project.description ?? "");
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function handleSave(event) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api.updateProject(id, { name, description });
      setEditing(false);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    setBusy(true);
    try {
      await api.deleteProject(id);
      navigate("/app/projects");
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  if (!data && !error) return <Spinner />;
  if (error && !data) return <ErrorBanner message={error} />;

  const { project, experiments } = data;

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>{project.name}</h1>
          <p className="lead">{project.description || "No description yet."}</p>
          <p className="small muted">
            Created {formatDateTime(project.createdAt)} · owner: you
          </p>
        </div>
        <div className="inline-actions">
          <Link to={`/app/projects/${id}/new-experiment`} className="btn btn-primary">New experiment</Link>
          <button className="btn" onClick={() => setEditing((visible) => !visible)}>
            {editing ? "Cancel edit" : "Edit details"}
          </button>
          <button className="btn btn-danger" onClick={() => setConfirmDelete(true)}>Delete</button>
        </div>
      </div>

      <ErrorBanner message={error} />

      {confirmDelete && (
        <WarnBanner>
          <div>
            <strong>Delete “{project.name}”?</strong> This permanently removes the project and all
            of its {experiments.length} experiment(s) and reports.
            <div className="inline-actions" style={{ marginTop: 10 }}>
              <button className="btn btn-danger btn-sm" onClick={handleDelete} disabled={busy}>
                {busy ? "Deleting…" : "Yes, delete permanently"}
              </button>
              <button className="btn btn-ghost btn-sm" onClick={() => setConfirmDelete(false)}>Cancel</button>
            </div>
          </div>
        </WarnBanner>
      )}

      {editing && (
        <div className="card" style={{ marginBottom: 18 }}>
          <h2>Edit project details</h2>
          <form onSubmit={handleSave}>
            <div className="field">
              <label htmlFor="name">Name</label>
              <input id="name" value={name} onChange={(event) => setName(event.target.value)} required minLength={2} maxLength={80} />
            </div>
            <div className="field">
              <label htmlFor="description">Description</label>
              <textarea id="description" value={description} onChange={(event) => setDescription(event.target.value)} maxLength={500} />
            </div>
            <button type="submit" className="btn-primary" disabled={busy}>{busy ? "Saving…" : "Save changes"}</button>
          </form>
        </div>
      )}

      <div className="card">
        <h2>Experiment history</h2>
        {experiments.length === 0 ? (
          <EmptyState
            title="No experiments in this project"
            action={
              <Link to={`/app/projects/${id}/new-experiment`} className="btn btn-primary">
                Run the first experiment
              </Link>
            }
          >
            Run the four-run differential experiment on the signup demo, or pick a scenario in
            the Authentication Lab.
          </EmptyState>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Scenario</th>
                  <th>Variant</th>
                  <th>Result</th>
                  <th>Finished</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {experiments.map((experiment) => (
                  <tr key={experiment.id}>
                    <td>{SCENARIO_LABELS[experiment.scenario] ?? experiment.scenario}</td>
                    <td><span className="badge badge-cyan">{experiment.variant}</span></td>
                    <td><StatusBadge result={experiment.result} status={experiment.status} /></td>
                    <td className="small muted">{formatDateTime(experiment.finishedAt ?? experiment.createdAt)}</td>
                    <td>
                      <Link
                        to={experiment.status === "completed" ? `/app/experiments/${experiment.id}` : `/app/experiments/${experiment.id}/running`}
                        className="btn btn-ghost btn-sm"
                      >
                        Open
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
