import { IconFolder, IconArrowRight, IconTrash } from "./Icons.jsx";
import StatusBadge from "./StatusBadge.jsx";

export default function ProjectCard({ project, onOpen, onDelete }) {
  return (
    <article className="card project-card">
      <div className="project-card-top">
        <span className="project-icon" aria-hidden="true">
          <IconFolder size={16} />
        </span>
        <StatusBadge tone="good">{(project.status ?? "ready").toUpperCase()}</StatusBadge>
      </div>
      <h3>{project.name}</h3>
      <p className="project-context">Shared controlled demo target</p>
      <p className="project-date">Created {new Date(project.createdAt).toLocaleDateString()}</p>
      <div className="project-card-footer">
        <button type="button" className="open-project" onClick={() => onOpen(project)}>
          Open demo
          <IconArrowRight size={14} />
        </button>
        <button
          type="button"
          className="delete-project"
          title={`Delete ${project.name}`}
          aria-label={`Delete ${project.name}`}
          onClick={() => onDelete(project)}
        >
          <IconTrash size={15} />
        </button>
      </div>
    </article>
  );
}
