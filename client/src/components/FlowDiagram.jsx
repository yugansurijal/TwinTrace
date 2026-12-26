/**
 * Flow diagram renderer. Draws the scenario flow from server-provided
 * node/edge definitions as an inline SVG.
 */
export function FlowDiagram({ flow }) {
  if (!flow?.nodes?.length) return null;

  const width = 900;
  const height = Math.max(...flow.nodes.map((n) => n.y)) + 70;
  const nodeWidth = 190;
  const nodeHeight = 40;

  const nodeCenter = (id) => {
    const n = flow.nodes.find((item) => item.id === id);
    return n ? { x: n.x + nodeWidth / 2, y: n.y + nodeHeight / 2 } : { x: 0, y: 0 };
  };

  return (
    <div>
      <svg className="flow-diagram" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Scenario flow diagram">
        {flow.edges.map((edge, index) => {
          const from = nodeCenter(edge.from);
          const to = nodeCenter(edge.to);
          const midX = (from.x + to.x) / 2;
          const path = `M ${from.x} ${from.y} C ${midX} ${from.y}, ${midX} ${to.y}, ${to.x} ${to.y}`;
          const labelX = midX;
          const labelY = (from.y + to.y) / 2 - 6;
          return (
            <g key={index}>
              <path className={`flow-edge ${edge.kind}`} d={path} markerEnd="url(#arrow)" />
              {edge.label && (
                <text className="flow-edge-label" x={labelX} y={labelY} textAnchor="middle">
                  {edge.label}
                </text>
              )}
            </g>
          );
        })}
        <defs>
          <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M 0 0 L 10 5 L 0 10 z" fill="#5b78a8" />
          </marker>
        </defs>
        {flow.nodes.map((n) => (
          <g key={n.id} className={`flow-node ${n.kind}`}>
            {n.kind === "user" || n.kind === "idp" || n.kind === "inbox" ? (
              <ellipse cx={n.x + nodeWidth / 2} cy={n.y + nodeHeight / 2} rx={nodeWidth / 2} ry={nodeHeight} />
            ) : (
              <rect x={n.x} y={n.y} width={nodeWidth} height={nodeHeight} rx="10" />
            )}
            <text x={n.x + nodeWidth / 2} y={n.y + nodeHeight / 2 + 4} textAnchor="middle">
              {n.label}
            </text>
          </g>
        ))}
      </svg>
      <div className="flow-legend">
        <span><span className="line" style={{ borderColor: "#5b78a8" }} /> flow</span>
        <span><span className="line" style={{ borderColor: "rgba(74,222,128,0.75)" }} /> approved</span>
        <span><span className="line" style={{ borderColor: "rgba(248,113,113,0.75)" }} /> unapproved</span>
      </div>
    </div>
  );
}
