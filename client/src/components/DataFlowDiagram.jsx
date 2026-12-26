import { IconSignal, IconShieldCheck, IconPulse, IconExternal, IconSearch } from "./Icons.jsx";

/* Pipeline: Synthetic information → Controlled browser → Captured network
   request → Destination → Comparison and findings.
   With real results the destination stage lists actual destinations;
   without results it stays explanatory — never fabricated activity. */
export default function DataFlowDiagram({ result }) {
  const findings = result?.findings ?? [];
  const destinations = [];
  for (const finding of findings) {
    const existing = destinations.find((item) => item.name === finding.destination);
    if (existing) {
      if (finding.influence === "UNEXPLAINED") existing.uncertain = true;
      else if (finding.approved) existing.approved = true;
      else existing.unapproved = true;
    } else {
      destinations.push({
        name: finding.destination,
        approved: finding.influence !== "UNEXPLAINED" && finding.approved,
        unapproved: finding.influence !== "UNEXPLAINED" && !finding.approved,
        uncertain: finding.influence === "UNEXPLAINED"
      });
    }
  }

  const hasRun = Boolean(result);

  return (
    <div className="flow-diagram card" aria-label="How an experiment works">
      <div className="flow-stage">
        <span className="stage-step">
          <IconSignal size={13} /> 01
        </span>
        <strong>Synthetic information</strong>
        <span className="stage-sub">
          Fake email and phone values — never real user data.
        </span>
      </div>
      <div className="flow-stage">
        <span className="stage-step">
          <IconShieldCheck size={13} /> 02
        </span>
        <strong>Controlled browser</strong>
        <span className="stage-sub">
          Four isolated sessions visit the demo application.
        </span>
      </div>
      <div className="flow-stage">
        <span className="stage-step">
          <IconPulse size={13} /> 03
        </span>
        <strong>Captured network request</strong>
        <span className="stage-sub">
          Every outgoing request is recorded locally.
        </span>
      </div>
      <div className="flow-stage">
        <span className="stage-step">
          <IconExternal size={13} /> 04
        </span>
        <strong>Destination</strong>
        <span className="stage-sub">
          Where each request actually went.
        </span>
        {hasRun ? (
          <span className="stage-destinations">
            {destinations.length === 0 && (
              <span className="mono-chip" style={{ fontSize: 10 }}>
                none recorded
              </span>
            )}
            {destinations.map((destination) => (
              <span
                key={destination.name}
                className="mono-chip"
                style={{
                  fontSize: 10,
                  color: destination.uncertain
                    ? "var(--warn-strong)"
                    : destination.approved
                      ? "var(--good-strong)"
                      : destination.unapproved
                        ? "var(--bad-strong)"
                        : "var(--text-2)"
                }}
              >
                {destination.name}
              </span>
            ))}
          </span>
        ) : (
          <span className="stage-destinations">
            <span className="mono-chip" style={{ fontSize: 10 }}>
              revealed after the experiment
            </span>
          </span>
        )}
      </div>
      <div className="flow-stage flow-stage--terminal">
        <span className="stage-step">
          <IconSearch size={13} /> 05
        </span>
        <strong>Comparison and findings</strong>
        <span className="stage-sub">
          Runs are compared; differences become findings with evidence.
        </span>
      </div>
    </div>
  );
}
