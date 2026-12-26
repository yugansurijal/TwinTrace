import React from 'react';

const industries = [
  {label:'Ecommerce', icon:'https://assets.21st.dev/42nd/studio/f59692bba691a1ac20d04168e388d9a367d29bd8b7a4941e480d1cdc03922f2f/assets/shopping-cart.svg', href:'https://www.helpscout.com/industry/ecommerce/'},
  {label:'Manufacturing & Logistics', icon:'https://assets.21st.dev/42nd/studio/f59692bba691a1ac20d04168e388d9a367d29bd8b7a4941e480d1cdc03922f2f/assets/settings.svg', href:'https://www.helpscout.com/industry/manufacturing-logistics/'},
  {label:'Insurance', icon:'https://assets.21st.dev/42nd/studio/f59692bba691a1ac20d04168e388d9a367d29bd8b7a4941e480d1cdc03922f2f/assets/shield-tick.svg', href:'https://www.helpscout.com/industry/insurance/'},
  {label:'SaaS', icon:'https://assets.21st.dev/42nd/studio/f59692bba691a1ac20d04168e388d9a367d29bd8b7a4941e480d1cdc03922f2f/assets/code-3.svg', href:'https://www.helpscout.com/industry/saas/'},
  {label:'Financial Services', icon:'https://assets.21st.dev/42nd/studio/f59692bba691a1ac20d04168e388d9a367d29bd8b7a4941e480d1cdc03922f2f/assets/bank.svg', href:'https://www.helpscout.com/industry/financial-services/'},
  {label:'Real Estate', icon:'https://assets.21st.dev/42nd/studio/f59692bba691a1ac20d04168e388d9a367d29bd8b7a4941e480d1cdc03922f2f/assets/home-door.svg', href:'https://www.helpscout.com/industry/property-management/'},
  {label:'Professional Services', icon:'https://assets.21st.dev/42nd/studio/f59692bba691a1ac20d04168e388d9a367d29bd8b7a4941e480d1cdc03922f2f/assets/store.svg', href:'https://www.helpscout.com/industry/professional-services/'},
  {label:'Property Management', icon:'https://assets.21st.dev/42nd/studio/f59692bba691a1ac20d04168e388d9a367d29bd8b7a4941e480d1cdc03922f2f/assets/buildings.svg', href:'https://www.helpscout.com/industry/property-management/'},
  {label:'Healthcare', icon:'https://assets.21st.dev/42nd/studio/f59692bba691a1ac20d04168e388d9a367d29bd8b7a4941e480d1cdc03922f2f/assets/square-plus.svg', href:'https://www.helpscout.com/industry/healthcare/'},
  {label:'Education', icon:'https://assets.21st.dev/42nd/studio/f59692bba691a1ac20d04168e388d9a367d29bd8b7a4941e480d1cdc03922f2f/assets/star.svg', href:'https://www.helpscout.com/industry/education/'}
];
const words=['customers','clients','patients','students','partners','suppliers','policyholders'];
export default function App(){
  return <main><section className="industries" aria-labelledby="industry-title"><div className="container">
    <div className="text-content"><h2 id="industry-title">Built for serving <span className="rotating" aria-hidden="true">{words.map((word,i)=><span key={word} style={{animationDelay:`${i*3}s`}}>{word}</span>)}</span><span className="sr-only">customers</span><br/>over years</h2><p>See everything Help Scout makes easier for teams just like yours.</p></div>
    <ul className="features">{industries.map((item,i)=><li key={item.label}><a href={item.href}><span className="icon-wrapper" style={{backgroundPosition:`${-(i%6)*30}px ${-(i%3)*20}px`}}><img className="icon" src={item.icon} alt=""/></span><span>{item.label}</span></a></li>)}</ul>
  </div></section></main>
}
