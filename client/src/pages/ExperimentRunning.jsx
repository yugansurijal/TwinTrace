import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api, SCENARIO_LABELS } from "../api.js";
import { Spinner, ErrorBanner, StatusBadge } from "../components/ui.jsx";

export default function ExperimentRunning() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [status, setStatus] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    let timer;

    async function poll() {
      try {
        const data = await api.experimentStatus(id);
        if (!active) return;
        setStatus(data);
        if (data.status === "completed") {
          if (data.result) {
            navigate(`/app/experiments/${id}`, { replace: true });
          }
          return;
        }
        if (data.status === "failed") return;
        timer = setTimeout(poll, 700);
      } catch (err) {
        if (active) setError(err.message);
      }
    }

    poll();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [id]);

  if (error) return <ErrorBanner message={error} />;
  if (!status) return <Spinner label="Connecting to the experiment…" />;

  const totalRuns = status.progress?.totalRuns ?? 4;
  const completed = status.progress?.completedRuns ?? 0;
  const currentRun = status.progress?.currentRun;

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Experiment running</h1>
          <p className="lead">
            Four isolated browser runs are executing against the controlled fixture. Each run
            uses a fresh browser context; all destinations are fulfilled locally.
          </p>
        </div>
        <StatusBadge status={status.status} result={status.result} />
      </div>

      <div className="card">
        <div className="progress-track">
          {["A1", "A2", "B", "C"].slice(0, totalRuns).map((label, index) => {
            const done = index < completed;
            const active = currentRun === label && status.status === "running";
            return (
              <div key={label} className={`progress-step${done ? " done" : ""}${active ? " active" : ""}`}>
                <span className="marker">{done ? "✓" : label}</span>
                <div>
                  <strong>Run {label}</strong>
                  <div className="small muted">
                    {done
                      ? "Captured."
                      : active
                        ? "Driving the controlled app and capturing requests…"
                        : "Waiting."}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        <p className="small muted" style={{ marginTop: 14 }}>
          {completed} of {totalRuns} runs captured. The page updates automatically when the
          comparison engine finishes; results are computed from the captured evidence, never
          predetermined.
        </p>
      </div>

      {status.status === "failed" && (
        <div className="card" style={{ marginTop: 18 }}>
          <h2>Experiment failed</h2>
          <ErrorBanner message={status.error ?? "The engine reported a failure."} />
          <Link to={`/app/experiments/${id}`} className="btn">Open experiment record</Link>
        </div>
      )}
    </div>
  );
}
