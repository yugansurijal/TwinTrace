import { RUN_PLAN, runState } from "../lib/results.js";
import { IconLoader, IconCheckCircle, IconXCircle, IconClock } from "./Icons.jsx";

const STATUS_ICONS = {
  running: IconLoader,
  captured: IconCheckCircle,
  error: IconXCircle,
  idle: IconClock
};

function RunInputRow({ label, value, changed }) {
  return (
    <div className={`run-input-row${changed ? " changed" : ""}`}>
      <span className="run-input-label">{label}</span>
      <span className="run-input-value" title={value}>
        {value}
      </span>
    </div>
  );
}

export default function ExperimentRunStep({ name, result, busy }) {
  const plan = RUN_PLAN[name];
  const state = runState(name, result, busy);
  const Icon = STATUS_ICONS[state.kind] ?? IconClock;
  const spinning = state.kind === "running";

  return (
    <article className="card run-step">
      <div className="run-id-row">
        <span className="run-id">{name}</span>
        <span className="overline" style={{ letterSpacing: "0.1em" }}>
          {name === "A1" ? "BASELINE" : name === "A2" ? "REPEAT" : name === "B" ? "EMAIL Δ" : "PHONE Δ"}
        </span>
      </div>
      <p className="run-purpose">{plan.purpose}</p>
      <div className="run-inputs">
        <RunInputRow label="Email" value={plan.email} changed={plan.emailChanged} />
        <RunInputRow label="Phone" value={plan.phone} changed={plan.phoneChanged} />
      </div>
      <div
        className={`run-status${state.kind === "running" ? " run-status--running" : ""}${state.kind === "captured" ? " run-status--captured" : ""}${state.kind === "error" ? " run-status--error" : ""}`}
      >
        <Icon
          size={13}
          className={spinning ? "spinner-icon" : undefined}
          style={spinning ? { animation: "spin 900ms linear infinite" } : undefined}
        />
        <span>{state.label}</span>
      </div>
    </article>
  );
}
