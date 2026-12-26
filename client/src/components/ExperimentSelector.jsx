/* Preserves the backend variant values exactly: leaky / fixed / noisy. */
const VARIANTS = [
  {
    value: "leaky",
    name: "Leaky",
    description: "Demonstrates an unapproved data flow reaching an outside destination."
  },
  {
    value: "fixed",
    name: "Fixed",
    description: "Demonstrates approved flows only — email to the mail service, phone to SMS."
  },
  {
    value: "noisy",
    name: "Noisy",
    description: "Introduces random variation to test how uncertainty is handled."
  }
];

export default function ExperimentSelector({ version, onChange, disabled = false }) {
  return (
    <fieldset
      className="variant-group"
      style={{ border: 0, padding: 0, margin: 0 }}
      disabled={disabled}
    >
      <legend className="overline" style={{ marginBottom: 10 }}>
        APPLICATION VARIANT
      </legend>
      {VARIANTS.map((variant) => (
        <label key={variant.value} className="variant-option">
          <input
            type="radio"
            name="application-variant"
            value={variant.value}
            checked={version === variant.value}
            onChange={() => onChange(variant.value)}
            disabled={disabled}
          />
          <span className="variant-name">
            {variant.name}
            <span className="mono">{variant.value}</span>
          </span>
          <p>{variant.description}</p>
        </label>
      ))}
    </fieldset>
  );
}
