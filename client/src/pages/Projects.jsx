import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, formatDateTime } from "../api.js";
import { Spinner, EmptyState, ErrorBanner } from "../components/ui.jsx";

export default function Projects() {
  const [projects, setProjects] = useState(null);
  const [error, setError] = useState(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [creating, setCreating] = useState(false);
  const [showForm, setShowForm] = useState(false);

  async function load() {
    try {
      const data = await api.projects();
      setProjects(data.projects);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleCreate(event) {
    event.preventDefault();
    setCreating(true);
    setError(null);
    try {
      await api.createProject({ name, description });
      setName("");
      setDescription("");
      setShowForm(false);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setCreating(false);
    }
  }

  if (!projects && !error) return <Spinner />;

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Projects</h1>
          <p className="lead">
            A project groups related experiments, for example one project per application you
            are auditing in the lab.
          </p>
        </div>
        <button className="btn btn-primary" data-tour="projects-create" onClick={() => setShowForm((visible) => !visible)}>
          {showForm ? "Cancel" : "Create project"}
        </button>
      </div>

      <ErrorBanner message={error} />

      {showForm && (
        <div className="card" style={{ marginBottom: 18 }}>
          <h2>New project</h2>
          <form onSubmit={handleCreate}>
            <div className="field">
              <label htmlFor="name">Name</label>
              <input
                id="name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="e.g. Signup flow audit"
                required
                minLength={2}
                maxLength={80}
              />
            </div>
            <div className="field">
              <label htmlFor="description">Description</label>
              <textarea
                id="description"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="What are you testing and why?"
                maxLength={500}
              />
            </div>
            <button type="submit" className="btn-primary" disabled={creating}>
              {creating ? "Creating…" : "Create project"}
            </button>
          </form>
        </div>
      )}

      {projects.length === 0 ? (
        <div data-tour="projects-list">
          <EmptyState
            title="No projects yet"
            action={
              <button className="btn btn-primary" onClick={() => setShowForm(true)}>
                Create your first project
              </button>
            }
          >
            Projects hold your experiment history. Create one to start running controlled privacy
            experiments.
          </EmptyState>
        </div>
      ) : (
        <div className="table-wrap" data-tour="projects-list">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Description</th>
                <th>Experiments</th>
                <th>Created</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {projects.map((project) => (
                <tr key={project.id}>
                  <td>
                    <Link to={`/app/projects/${project.id}`}><strong>{project.name}</strong></Link>
                  </td>
                  <td className="small muted wrap-anywhere">{project.description || "None"}</td>
                  <td>{project.experimentCount ?? 0}</td>
                  <td className="small muted">{formatDateTime(project.createdAt)}</td>
                  <td>
                    <Link to={`/app/projects/${project.id}`} className="btn btn-ghost btn-sm">Open</Link>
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
