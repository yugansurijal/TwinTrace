const reasons = [
  { label: 'Happier customers', value: '25', description: 'higher CSAT than industry averages' },
  { label: 'Room to grow', value: '80', description: 'of companies stay for 4+ years' },
  { label: 'Faster service', value: '99', description: 'of our customers hear back in < 24 hours' },
];

export default function App() {
  return (
    <main>
      <section className="reasons" aria-labelledby="why-switch-to-help-scout">
        <div className="container">
          <h3 id="why-switch-to-help-scout">Why switch to Help Scout?</h3>
          <div className="statistics">
            {reasons.map(reason => (
              <div className="statistic" key={reason.value}>
                <span className="label">{reason.label}</span>
                <div className="stat-value">
                  <div className="number-wrapper">
                    <span className="number">{reason.value}</span>
                    <span className="percent">%</span>
                  </div>
                </div>
                <div className="description"><p>{reason.description}</p></div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
