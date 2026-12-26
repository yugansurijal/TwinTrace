import HeroAndPrimaryCallsTo from "../sections/hero-and-primary-calls-to/App.jsx";
import "../sections/hero-and-primary-calls-to/style.css";
import ServiceStandardsAndAi from "../sections/service-standards-and-ai/App.jsx";
import "../sections/service-standards-and-ai/style.css";
import CustomerBrands from "../sections/customer-brands/App.jsx";
import "../sections/customer-brands/style.css";
import FourProductIntroduction from "../sections/four-product-introduction/App.jsx";
import "../sections/four-product-introduction/style.css";
import Inbox from "../sections/inbox/App.jsx";
import "../sections/inbox/style.css";
import Envoy from "../sections/envoy/App.jsx";
import "../sections/envoy/style.css";
import Copilot from "../sections/copilot/App.jsx";
import "../sections/copilot/style.css";
import Signal from "../sections/signal/App.jsx";
import "../sections/signal/style.css";
import ReasonsToSwitch from "../sections/reasons-to-switch/App.jsx";
import "../sections/reasons-to-switch/style.css";
import SwitchingFromAHelpDesk from "../sections/switching-from-a-help-desk/App.jsx";
import "../sections/switching-from-a-help-desk/style.css";
import IndustriesServed from "../sections/industries-served/App.jsx";
import "../sections/industries-served/style.css";
import CustomerExperience from "../sections/customer-experience/App.jsx";
import "../sections/customer-experience/style.css";
import CompanyPhilosophy from "../sections/company-philosophy/App.jsx";
import "../sections/company-philosophy/style.css";
import ReadyToGo from "../sections/ready-to-go/App.jsx";
import "../sections/ready-to-go/style.css";
import Footer from "../sections/footer/App.jsx";
import "../sections/footer/style.css";

export default function Landing() {
  return (
    <>
      <div className="hero-and-primary-calls-to-root"><HeroAndPrimaryCallsTo /></div>
      <div className="service-standards-and-ai-root"><ServiceStandardsAndAi /></div>
      <div className="customer-brands-root"><CustomerBrands /></div>
      <div className="four-product-introduction-root"><FourProductIntroduction /></div>
      <div className="inbox-root"><Inbox /></div>
      <div className="envoy-root"><Envoy /></div>
      <div className="copilot-root"><Copilot /></div>
      <div className="signal-root"><Signal /></div>
      <div className="reasons-to-switch-root"><ReasonsToSwitch /></div>
      <div className="switching-from-a-help-desk-root"><SwitchingFromAHelpDesk /></div>
      <div className="industries-served-root"><IndustriesServed /></div>
      <div className="customer-experience-root"><CustomerExperience /></div>
      <div className="company-philosophy-root"><CompanyPhilosophy /></div>
      <div className="ready-to-go-root"><ReadyToGo /></div>
      <div className="footer-root"><Footer /></div>
    </>
  );
}
