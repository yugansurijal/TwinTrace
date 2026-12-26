const resources = [
  {
    title: 'Customer Feedback Lessons from Lyft, Square, and Google',
    category: 'Customer Service',
    image: 'https://assets.21st.dev/42nd/studio/2dd420908bc7d14da7deb3352a5ff91010354f03529a27e545e50c3e9abc2d3c/assets/podcast.jpg',
    href: 'https://www.helpscout.com/blog/customer-feedback-lessons-from-lyft-square-google/',
  },
  {
    title: 'Seasonal Release: From Conversations to Context',
    category: 'Latest Product Updates',
    image: 'https://assets.21st.dev/42nd/studio/2dd420908bc7d14da7deb3352a5ff91010354f03529a27e545e50c3e9abc2d3c/assets/seasonal.gif',
    href: 'https://www.helpscout.com/seasonal-release-2026-h2/',
  },
  {
    title: 'Your AI Support Strategy Playbook',
    category: 'Support Toolkit',
    image: 'https://assets.21st.dev/42nd/studio/2dd420908bc7d14da7deb3352a5ff91010354f03529a27e545e50c3e9abc2d3c/assets/playbook.jpg',
    href: 'https://www.helpscout.com/resources/ai-playbook/',
  },
  {
    title: '8 Actionable Client Communication Tips',
    category: 'Customer Service',
    image: 'https://assets.21st.dev/42nd/studio/2dd420908bc7d14da7deb3352a5ff91010354f03529a27e545e50c3e9abc2d3c/assets/communication.png',
    href: 'https://www.helpscout.com/blog/client-communication-best-practices/',
  },
];

export default function App() {
  return (
    <main>
      <section className="resources" aria-labelledby="resources-heading">
        <div className="container">
          <div className="intro">
            <h2 id="resources-heading">Stay sharp with the latest on CX</h2>
            <p>Every day, we’re writing, teaching, and building for service-minded teams. Grab a guide, join a training, or listen to our podcast.</p>
          </div>
          <div className="cards">
            {resources.map(resource => (
              <a className="resource-card" key={resource.title} href={resource.href}>
                <figure><img src={resource.image} alt={resource.title} /></figure>
                <article>
                  <span className="category">{resource.category}</span>
                  <h3>{resource.title}</h3>
                </article>
              </a>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
