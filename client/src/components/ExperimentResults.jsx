import StatusBadge from "./StatusBadge.jsx";
import FindingsList from "./FindingsList.jsx";
import { STATUS_META, statusTone } from "../lib/results.js";
import { IconAlertTriangle, IconAlertCircle } from "./Icons.jsx";

/* Investigation-report interface: overall result → explanation →
   destination-level findings → expandable evidence. */
export default function ExperimentResults({ result }) {
  const tone = statusTone(result.status);
  const meta = STATUS_META[result.status] ?? STATUS_META["CANNOT DECIDE"];
  const findings = result.findings ?? [];
  const violations = result.violations ?? [];
  const unexplained = findings.filter((finding) => finding.influence === "UNEXPLAINED");

  return (
    <section className="results-section" aria-label="Experiment results">
      <div className={`result-banner result-banner--${tone === "good" ? "pass" : tone === "bad" ? "fail" : "warn"}`}>
        <div className="result-copy" style={{ flex: 1 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
            <StatusBadge tone={tone} large>
              {result.status}
            </StatusBadge>
            <span className="mono muted-2" style={{ fontSize: 11 }}>
              VARIANT: {String(result.version ?? "").toUpperCase()}
            </span>
          </div>
          <h3 style={{ marginTop: 13 }}>{meta.title}</h3>
          <p>{result.reason || meta.explanation}</p>
          <div className="result-meta">
            <span className="mono-chip">{findings.length} finding(s)</span>
            <span className="mono-chip">{violations.length} violation(s)</span>
            {unexplained.length > 0 && (
              <span className="mono-chip" style={{ color: "var(--warn-strong)" }}>
                {unexplained.length} unexplained
              </span>
            )}
            {result.runs &&
              ["A1", "A2", "B", "C"].map((name) => {
                const run = result.runs[name];
                if (!run) return null;
                const ok = run.status === "captured";
                return (
                  <span
                    key={name}
                    className="mono-chip"
                    style={{ color: ok ? "var(--good)" : "var(--bad-strong)" }}
                  >
                    {name}: {ok ? "captured" : "failed"}
                  </span>
                );
              })}
          </div>
        </div>
      </div>

      {violations.length > 0 && (
        <div className="notice-card" style={{ marginTop: 16 }}>
          <IconAlertTriangle size={17} />
          <div>
            <strong>{violations.length} unapproved {violations.length === 1 ? "flow" : "flows"} detected</strong>
            <p>
              Input-dependent data reached {violations.length === 1 ? "a destination" : "destinations"} outside
              the approved list. Unapproved means outside the demo's approved flow — not proof of malicious intent.
            </p>
          </div>
        </div>
      )}

      {tone === "warn" && violations.length === 0 && (
        <div className="notice-card" style={{ marginTop: 16 }}>
          <IconAlertCircle size={17} />
          <div>
            <strong>Why no verdict?</strong>
            <p>
              {result.reason ||
                "Repeated runs disagreed or a run was missing, so the comparison could not separate real dependencies from noise. Treat missing evidence as an open question, not a pass."}
            </p>
          </div>
        </div>
      )}

      <div className="findings-block">
        <div className="findings-heading">
          <h3>Destination-level findings</h3>
          <span className="mono">EVIDENCE FROM 4 ISOLATED RUNS</span>
        </div>
        <FindingsList findings={findings} runs={result.runs} />
        <p className="findings-note">
          Approval reflects only the demo's approved destination list (mail.test for email data,
          sms.test for phone data). TwinTrace observes network behaviour — it does not conclude
          that any company sells personal information.
        </p>
      </div>
    </section>
  );
}
