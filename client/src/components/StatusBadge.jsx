const TONES = {
  neutral: "status-badge",
  good: "status-badge status-badge--good",
  bad: "status-badge status-badge--bad",
  warn: "status-badge status-badge--warn"
};

export default function StatusBadge({ tone = "neutral", large = false, children }) {
  const className = `${TONES[tone] ?? TONES.neutral}${large ? " status-badge--large" : ""}`;
  return (
    <span className={className}>
      <i aria-hidden="true" />
      {children}
    </span>
  );
}
