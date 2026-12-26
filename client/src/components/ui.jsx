export function StatusBadge({ result, status }) {
  if (status === "running" || status === "queued") {
    return (
      <span className="badge badge-running">
        <span className="dot pulse" /> {status === "queued" ? "Queued" : "Running"}
      </span>
    );
  }
  if (status === "failed") {
    return <span className="badge badge-failed">Failed</span>;
  }
  if (result === "PASS") return <span className="badge badge-pass">PASS</span>;
  if (result === "FAIL") return <span className="badge badge-fail">FAIL</span>;
  if (result === "CANNOT DECIDE") {
    return <span className="badge badge-inconclusive">CANNOT DECIDE</span>;
  }
  return <span className="badge badge-neutral">{result ?? "Pending"}</span>;
}

export function Spinner({ label = "Loading…" }) {
  return (
    <div className="loading-block">
      <div className="spinner" />
      <span>{label}</span>
    </div>
  );
}

export function EmptyState({ title, children, action }) {
  return (
    <div className="empty-state">
      <div className="icon" aria-hidden="true">
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="4" width="18" height="13" rx="2" />
          <path d="M3 9h18" />
          <path d="M12 17v4" />
          <path d="M8 21h8" />
        </svg>
      </div>
      <h3>{title}</h3>
      <p>{children}</p>
      {action}
    </div>
  );
}

export function ErrorBanner({ message }) {
  if (!message) return null;
  return <div className="banner banner-error">{message}</div>;
}

export function InfoBanner({ children }) {
  return <div className="banner banner-info">{children}</div>;
}

export function WarnBanner({ children }) {
  return <div className="banner banner-warn">{children}</div>;
}

/** Hand-rolled SVG donut for the status distribution. */
export function DonutChart({ byResult }) {
  const parts = [
    { label: "PASS", value: byResult?.PASS ?? 0, color: "#4ade80" },
    { label: "FAIL", value: byResult?.FAIL ?? 0, color: "#f87171" },
    { label: "CANNOT DECIDE", value: byResult?.["CANNOT DECIDE"] ?? 0, color: "#fbbf24" }
  ];
  const total = parts.reduce((sum, part) => sum + part.value, 0);
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div style={{ display: "flex", gap: 22, alignItems: "center", flexWrap: "wrap" }}>
      <svg width="140" height="140" viewBox="0 0 140 140">
        <circle cx="70" cy="70" r={radius} fill="none" stroke="#16223c" strokeWidth="16" />
        {total > 0 &&
          parts.map((part) => {
            if (part.value === 0) return null;
            const length = (part.value / total) * circumference;
            const dash = `${length} ${circumference - length}`;
            const element = (
              <circle
                key={part.label}
                cx="70"
                cy="70"
                r={radius}
                fill="none"
                stroke={part.color}
                strokeWidth="16"
                strokeDasharray={dash}
                strokeDashoffset={-offset}
                transform="rotate(-90 70 70)"
                strokeLinecap="butt"
              />
            );
            offset += length;
            return element;
          })}
        <text x="70" y="66" textAnchor="middle" fill="#e6edf7" fontSize="24" fontWeight="800">
          {total}
        </text>
        <text x="70" y="84" textAnchor="middle" fill="#8fa0b8" fontSize="10">
          completed
        </text>
      </svg>
      <div className="bar-list" style={{ minWidth: 190 }}>
        {parts.map((part) => (
          <div className="bar-row" key={part.label} style={{ gridTemplateColumns: "120px 1fr 40px" }}>
            <span>{part.label}</span>
            <span className="bar-track">
              <span
                className="bar-fill"
                style={{ width: `${total ? (part.value / total) * 100 : 0}%`, background: part.color }}
              />
            </span>
            <span className="count">{part.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function BarList({ items, formatLabel }) {
  const max = Math.max(1, ...items.map((item) => item.count));
  return (
    <div className="bar-list">
      {items.map((item) => (
        <div className="bar-row" key={`${item.scenario}-${item.variant}`}>
          <span>{formatLabel(item)}</span>
          <span className="bar-track">
            <span className="bar-fill" style={{ width: `${(item.count / max) * 100}%` }} />
          </span>
          <span className="count">{item.count}</span>
        </div>
      ))}
    </div>
  );
}
