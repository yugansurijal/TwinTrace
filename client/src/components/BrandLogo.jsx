/* Uses the real logo assets at their original 3:1 proportions.
   variant "dark" = dark artwork for light backgrounds;
   variant "light" = white artwork for dark backgrounds.
   The files live in client/public, so they are referenced by absolute URL. */
const DARK = "/twintrace-logo.svg";
const LIGHT = "/twintrace-logo-white.svg";

export default function BrandLogo({ variant = "light", height = 22, alt = "TwinTrace" }) {
  return (
    <span className="brand-logo" style={{ display: "inline-flex", lineHeight: 0 }}>
      <img
        src={variant === "dark" ? DARK : LIGHT}
        alt={alt}
        style={{ height, width: "auto" }}
      />
    </span>
  );
}
