export default function PrimaryButton({
  children,
  busy = false,
  busyLabel,
  paper = false,
  full = false,
  type = "button",
  ...props
}) {
  const className = [
    "primary-button",
    paper ? "primary-button--paper" : "",
    full ? "primary-button--full" : ""
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <button className={className} type={type} disabled={busy || props.disabled} {...props}>
      {busy ? (
        <>
          <span className="spinner" aria-hidden="true" />
          {busyLabel ?? "Working…"}
        </>
      ) : (
        children
      )}
    </button>
  );
}
