export default function TourProgress({ completedCount, totalCount }) {
  const pct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
  return (
    <div className="tour-progress">
      <div className="tour-progress-head">
        <span>Tour progress</span>
        <span>
          {completedCount}/{totalCount} completed
        </span>
      </div>
      <div className="tour-progress-track">
        <div className="tour-progress-fill" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
