import { useEffect } from "react";
import PrimaryButton from "./PrimaryButton.jsx";
import { IconX } from "./Icons.jsx";

export default function CreateProjectModal({
  open,
  name,
  setName,
  busy,
  error,
  onClose,
  onSubmit
}) {
  useEffect(() => {
    if (!open) return undefined;
    function onKeyDown(event) {
      if (event.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <form
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-label="Create a project"
        onSubmit={onSubmit}
      >
        <button type="button" className="modal-close" aria-label="Close" onClick={onClose}>
          <IconX size={16} />
        </button>
        <span className="overline">NEW WORKSPACE PROJECT</span>
        <h2 style={{ margin: "12px 0 8px", fontSize: 22 }}>Create a project</h2>
        <p className="muted" style={{ fontSize: 12.5, marginBottom: 22, lineHeight: 1.6 }}>
          Projects organise your work against TwinTrace's controlled demo application.
        </p>
        <label className="field-label">
          Project name
          <input
            className="input"
            autoFocus
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="e.g. Signup privacy audit"
            minLength={2}
            maxLength={60}
            required
          />
        </label>
        {error && (
          <p className="form-error" role="alert" style={{ marginTop: 14 }}>
            {error}
          </p>
        )}
        <div className="modal-actions">
          <button type="button" className="secondary-button" onClick={onClose}>
            Cancel
          </button>
          <PrimaryButton type="submit" busy={busy} busyLabel="Creating…">
            Create project
          </PrimaryButton>
        </div>
      </form>
    </div>
  );
}
