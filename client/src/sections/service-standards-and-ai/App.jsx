const benefits = [
  { title: 'Replies hit the mark', description: 'Our AI agent, Scout, resolves 73% of the requests it receives on average.' },
  { title: 'Handoffs carry context', description: 'Teams respond to 56% more messages in their first year with nothing lost across escalations.' },
  { title: 'Trends surface early', description: 'Proactive monitoring lets you act while there’s still time to get ahead of issues, so customers (and leadership) stay happy.' }
];

export default function App() {
  return <main className="section-frame">
    <section className="service-standards" aria-labelledby="standards-heading">
      <div className="container">
        <h2 id="standards-heading"><span>Most AI support platforms force teams to compromise on service.</span>With Help&nbsp;Scout, even the highest standards scale.</h2>
        <div className="benefits">
          {benefits.map(({ title, description }) => <article className="benefit" key={title}>
            <div className="circle" aria-hidden="true" />
            <h3>{title}</h3>
            <p>{description}</p>
          </article>)}
        </div>
      </div>
    </section>
  </main>;
}
