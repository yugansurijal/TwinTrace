import { useEffect, useState } from "react";
import { api } from "../api.js";
import PageHeader from "../components/PageHeader.jsx";
import ProjectCard from "../components/ProjectCard.jsx";
import CreateProjectModal from "../components/CreateProjectModal.jsx";
import EmptyState from "../components/EmptyState.jsx";
import PrimaryButton from "../components/PrimaryButton.jsx";
import { IconPlus, IconFolder, IconPulse, IconShieldCheck, IconSignal } from "../components/Icons.jsx";

export default function DashboardView({ onOpenProject }) {
  const [projects, setProjects] = useState([]);
  const [name, setName] = useState("");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");
  const [loadError, setLoadError] = useState("");
  const [showCreate, setShowCreate] = useState(false);

  async function loadProjects() {
    try {
      const result = await api("/projects");
      setProjects(result.projects);
      setLoadError("");
    } catch (problem) {
      setLoadError(problem.message);
    }
  }

  useEffect(() => {
    loadProjects();
  }, []);

  async function createProject(event) {
    event.preventDefault();
    setCreating(true);
    setError("");
    try {
      await api("/projects", { method: "POST", body: JSON.stringify({ name }) });
      setName("");
      setShowCreate(false);
      await loadProjects();
    } catch (problem) {
      setError(problem.message);
    } finally {
      setCreating(false);
    }
  }

  async function removeProject(project) {
    if (!window.confirm(`Delete "${project.name}" and its workspace entry?`)) return;
    try {
      await api(`/projects/${project.id}`, { method: "DELETE" });
      setProjects((items) => items.filter((item) => item.id !== project.id));
    } catch (problem) {
      setLoadError(problem.message);
    }
  }

  return (
    <>
      <PageHeader
        overline="PRIVACY INVESTIGATION WORKSPACE"
        title="Overview"
        intro="Create projects, open the controlled demo application, and run four-run experiments that reveal where synthetic signup data travels."
        actions={
          <PrimaryButton onClick={() => setShowCreate(true)}>
            <IconPlus size={15} />
            New project
          </PrimaryButton>
        }
      />

      <div className="workspace-strip" aria-label="Workspace facts">
        <span className="strip-item">
          <IconFolder size={13} />
          <strong>{projects.length}</strong> project{projects.length === 1 ? "" : "s"}
        </span>
        <span className="strip-item">
          <IconShieldCheck size={13} />
          Demo target: <strong>controlled signup application</strong>
        </span>
        <span className="strip-item">
          <IconSignal size={13} />
          Method: <strong>four-run differential test</strong>
        </span>
      </div>

      <div className="card quickstart-card">
        <div className="quickstart-copy">
          <strong>Run a privacy experiment</strong>
          <p>
            Four isolated browser sessions test the demo's signup flow with synthetic values, then
            compare what was sent where.
          </p>
        </div>
        <button type="button" className="text-button" onClick={() => onOpenProject(null)}>
          Open demo application
          <IconPulse size={14} />
        </button>
      </div>

      <div className="section-heading">
        <div>
          <h2>Projects</h2>
          <p>Your controlled test applications.</p>
        </div>
      </div>

      {loadError && (
        <p className="form-error" role="alert" style={{ marginBottom: 16 }}>
          {loadError}
        </p>
      )}

      {projects.length === 0 ? (
        <EmptyState
          icon={<IconPulse size={20} />}
          title="No projects yet"
          action={
            <PrimaryButton onClick={() => setShowCreate(true)}>
              <IconPlus size={15} />
              Create your first project
            </PrimaryButton>
          }
        >
          Projects organise your work against the shared controlled demo. Create one, then run the
          signup-flow privacy experiment to see where synthetic data goes.
        </EmptyState>
      ) : (
        <div className="project-grid">
          {projects.map((project) => (
            <ProjectCard
              key={project.id}
              project={project}
              onOpen={onOpenProject}
              onDelete={removeProject}
            />
          ))}
        </div>
      )}

      <div className="notice-card">
        <IconShieldCheck size={17} />
        <div>
          <strong>Safe testing by design</strong>
          <p>
            TwinTrace currently runs its built-in demo only. It does not visit external websites,
            submit public forms, or send real user data. All demo destinations use reserved .test
            hostnames intercepted locally.
          </p>
        </div>
      </div>

      <CreateProjectModal
        open={showCreate}
        name={name}
        setName={setName}
        busy={creating}
        error={error}
        onClose={() => setShowCreate(false)}
        onSubmit={createProject}
      />
    </>
  );
}
