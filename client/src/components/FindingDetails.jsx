import { evidencePerRun, findingMeaning, RUN_NAMES } from "../lib/results.js";

function fmt(value) {
  if (value === null) return "not observed";
  return value.length > 64 ? `${value.slice(0, 61)}…` : value;
}

export default function FindingDetails({ finding, runs }) {
  const { values, differs } = evidencePerRun(finding, runs);

  return (
    <div className="finding-details">
      <dl className="details-grid">
        <div className="detail-line">
          <dt>REQUEST PATH</dt>
          <dd>
            {finding.method} {finding.destination}
            {finding.path}
          </dd>
        </div>
        <div className="detail-line">
          <dt>INFLUENCED FIELD</dt>
          <dd>{finding.field}</dd>
        </div>
        <div className="detail-line">
          <dt>APPROVAL STATUS</dt>
          <dd className={finding.approved ? "value-changed" : undefined}>
            {finding.influence === "UNEXPLAINED"
              ? "Undetermined — variation is unexplained"
              : finding.approved
                ? "Approved destination for this data type"
                : "Not on the approved destination list"}
          </dd>
        </div>
      </dl>

      <div className="per-run">
        <p className="per-run-title">OBSERVED VALUE PER RUN</p>
        {RUN_NAMES.map((name) => (
          <div
            key={name}
            className={`per-run-row${differs && values[name] !== values.A1 ? " run-value-differs" : ""}`}
          >
            <span className="run-tag">{name}</span>
            <span className="run-value" title={values[name] ?? undefined}>
              {fmt(values[name])}
            </span>
          </div>
        ))}
      </div>

      <p className="finding-meaning">{findingMeaning(finding)}</p>
    </div>
  );
}
