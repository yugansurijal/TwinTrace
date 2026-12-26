import React from 'react';

function ComparisonCard({ title, children, image, alt, href, cta }) {
  return <a className="card comparison" href={href}>
    <div className="content"><h3>{title}</h3><p>{children}</p></div>
    <div className="image"><img src={image} alt={alt} /></div>
    <div className="cta">{cta} →</div>
  </a>;
}

export default function App() {
  return <main><section className="switching-section" aria-label="Switching to Help Scout">
    <div className="cards">
      <ComparisonCard title="Switching from a help desk" image="https://assets.21st.dev/42nd/studio/6624f093cf786e23576b43d74e083141544aa5cb7f0301fe303718e6ca5472ba/assets/other.png" alt="Help desk platforms with migration checkmarks" href="https://www.helpscout.com/switch-from-other-help-desks/" cta="Compare vs. help desks">
        Whether you’re butting heads with a bloated platform or looking to raise your standard of service, Help Scout is built for the way teams actually work.
      </ComparisonCard>
      <ComparisonCard title="Switching from Gmail or Outlook" image="https://assets.21st.dev/42nd/studio/6624f093cf786e23576b43d74e083141544aa5cb7f0301fe303718e6ca5472ba/assets/email.png" alt="Gmail and Outlook connected to a Help Scout email inbox" href="https://www.helpscout.com/switch-from-gmail-and-outlook/" cta="Compare vs. email">
        Teams relying on basic email are constantly guessing who has what, digging for context in old threads, and losing hours to manual organizing. All that goes away in Help Scout.
      </ComparisonCard>
      <div className="card security">
        <div className="content"><h3>Peace of mind for businesses with more to protect</h3><p>Help Scout is HIPAA and SOC 2 Type II compliant, so you can keep customer data secure without giving up the personal support they expect.</p></div>
        <div className="image"><img src="https://assets.21st.dev/42nd/studio/6624f093cf786e23576b43d74e083141544aa5cb7f0301fe303718e6ca5472ba/assets/security.gif" alt="Animated security lock over a protected customer inbox" /></div>
      </div>
    </div>
  </section></main>;
}
