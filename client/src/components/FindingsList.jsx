import { Fragment, useState } from "react";
import FindingDetails from "./FindingDetails.jsx";
import EmptyState from "./EmptyState.jsx";
import { IconChevronDown, IconSearch } from "./Icons.jsx";

function ApprovalCell({ finding }) {
  if (finding.influence === "UNEXPLAINED") {
    return <span className="mono-chip" style={{ color: "var(--warn-strong)" }}>UNDETERMINED</span>;
  }
  return finding.approved ? (
    <span className="mono-chip" style={{ color: "var(--good-strong)" }}>APPROVED</span>
  ) : (
    <span className="mono-chip" style={{ color: "var(--bad-strong)" }}>UNAPPROVED</span>
  );
}

function InfluenceCell({ finding }) {
  const color =
    finding.influence === "UNEXPLAINED"
      ? "var(--warn-strong)"
      : finding.influence === "EMAIL" || finding.influence === "PHONE"
        ? "var(--text)"
        : "var(--text-2)";
  return <span className="mono" style={{ color }}>{finding.influence}</span>;
}

export default function FindingsList({ findings, runs }) {
  const [openKey, setOpenKey] = useState(null);

  if (!findings || findings.length === 0) {
    return (
      <div className="card findings-card">
        <EmptyState
          icon={<IconSearch size={20} />}
          title="No input-dependent flows observed"
        >
          No captured request field changed when the synthetic email or phone value changed.
          Missing evidence is never treated as a security guarantee — it only reflects what
          these four runs observed.
        </EmptyState>
      </div>
    );
  }

  return (
    <div className="card findings-card">
      <table className="evidence-table">
        <thead>
          <tr>
            <th style={{ width: 34 }} aria-label="Expand" />
            <th>Destination</th>
            <th>Path</th>
            <th>Method</th>
            <th>Field</th>
            <th>Influence</th>
            <th>Approval</th>
          </tr>
        </thead>
        <tbody>
          {findings.map((finding) => {
            const key = `${finding.destination}|${finding.path}|${finding.method}|${finding.field}`;
            const open = openKey === key;
            return (
              <Fragment key={key}>
                <tr>
                  <td className="cell-expand" data-label="">
                    <button
                      type="button"
                      className="row-expand"
                      data-open={open}
                      aria-expanded={open}
                      aria-label={open ? "Collapse evidence details" : "Expand evidence details"}
                      onClick={() => setOpenKey(open ? null : key)}
                    >
                      <IconChevronDown size={13} />
                    </button>
                  </td>
                  <td data-label="Destination">
                    <span className="mono" style={{ color: "var(--text)" }}>
                      {finding.destination}
                    </span>
                  </td>
                  <td data-label="Path">
                    <span className="mono-chip cell-right">{finding.path}</span>
                  </td>
                  <td data-label="Method">
                    <span className="mono cell-right">{finding.method}</span>
                  </td>
                  <td data-label="Field">
                    <span className="mono cell-right">{finding.field}</span>
                  </td>
                  <td data-label="Influence">
                    <span className="cell-right">
                      <InfluenceCell finding={finding} />
                    </span>
                  </td>
                  <td data-label="Approval">
                    <span className="cell-right">
                      <ApprovalCell finding={finding} />
                    </span>
                  </td>
                </tr>
                {open && (
                  <tr>
                    <td colSpan={7} style={{ padding: 0 }}>
                      <FindingDetails finding={finding} runs={runs} />
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
