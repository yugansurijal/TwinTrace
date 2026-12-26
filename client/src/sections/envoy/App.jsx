export default function App() {
  return (
    <main className="envoy-page">
      <section className="envoy" aria-labelledby="envoy-title">
        <img className="background" src="https://assets.21st.dev/42nd/studio/90f4c06d827716828481c7c9a501ee50ae3aa00c1a8dad26f642e286682b51eb/assets/background.avif" alt="" />
        <div className="container">
          <div className="grid">
            <div className="content">
              <h2 id="envoy-title">AI built for the right response, not just the fastest</h2>
              <p>Envoy combines frontier models with insights learned from 3+ billion conversations. The result? Your own powerful AI agent, Scout, that delivers accurate answers, smooth escalations, and judgment that reflects your own.</p>
              <a className="explore" href="https://www.helpscout.com/agent/">Explore Envoy</a>
            </div>
            <div className="image-col">
              <img className="chart" src="https://assets.21st.dev/42nd/studio/90f4c06d827716828481c7c9a501ee50ae3aa00c1a8dad26f642e286682b51eb/assets/chart.png" width="365" height="552" alt="AI Engagement: 21,991 sessions across Docs Search, AI Answers and email. Scout: 6,109 sessions, showing resolved sessions, unresolved sessions and human escalation." />
            </div>
            <div className="testimonial">
              <blockquote>Scout frees us up to create ‘wow moments’ for customers.</blockquote>
              <div className="customer">
                <div className="signature"><span>eCatholic</span><img src="https://assets.21st.dev/42nd/studio/90f4c06d827716828481c7c9a501ee50ae3aa00c1a8dad26f642e286682b51eb/assets/arrow.svg" width="13" height="16" alt="" /></div>
                <a href="https://www.helpscout.com/customers/ecatholic/">Read the story</a>
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
