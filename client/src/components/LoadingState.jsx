import BrandLogo from "./BrandLogo.jsx";

export default function LoadingState({ label = "Preparing your workspace…" }) {
  return (
    <div className="loading-screen" role="status">
      <BrandLogo variant="light" height={26} />
      <div className="loading-bar" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}
