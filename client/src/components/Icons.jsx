/* Consistent 24px stroke icon set. No emoji anywhere in the UI. */

function Base({ size = 16, children, ...props }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {children}
    </svg>
  );
}

export function IconGrid(props) {
  return (
    <Base {...props}>
      <rect x="4" y="4" width="6.5" height="6.5" rx="1.5" />
      <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" />
      <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" />
      <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" />
    </Base>
  );
}

export function IconPulse(props) {
  return (
    <Base {...props}>
      <path d="M3 12h4l2.5-6.5L14 18l2.5-6H21" />
    </Base>
  );
}

export function IconUser(props) {
  return (
    <Base {...props}>
      <circle cx="12" cy="8" r="3.6" />
      <path d="M5 20c1.3-3.1 4-4.6 7-4.6s5.7 1.5 7 4.6" />
    </Base>
  );
}

export function IconLogout(props) {
  return (
    <Base {...props}>
      <path d="M14 4h4.5A1.5 1.5 0 0 1 20 5.5v13a1.5 1.5 0 0 1-1.5 1.5H14" />
      <path d="M9 16l-4-4 4-4" />
      <path d="M5 12h10" />
    </Base>
  );
}

export function IconPlus(props) {
  return (
    <Base {...props}>
      <path d="M12 5v14M5 12h14" />
    </Base>
  );
}

export function IconTrash(props) {
  return (
    <Base {...props}>
      <path d="M4 7h16" />
      <path d="M9.5 7V5.2A1.2 1.2 0 0 1 10.7 4h2.6a1.2 1.2 0 0 1 1.2 1.2V7" />
      <path d="M6.5 7l1 12.1a1.5 1.5 0 0 0 1.5 1.4h6a1.5 1.5 0 0 0 1.5-1.4l1-12.1" />
      <path d="M10 11v6M14 11v6" />
    </Base>
  );
}

export function IconChevronDown(props) {
  return (
    <Base {...props}>
      <path d="M6 9.5l6 6 6-6" />
    </Base>
  );
}

export function IconArrowLeft(props) {
  return (
    <Base {...props}>
      <path d="M19 12H5" />
      <path d="M11 6l-6 6 6 6" />
    </Base>
  );
}

export function IconArrowRight(props) {
  return (
    <Base {...props}>
      <path d="M5 12h14" />
      <path d="M13 6l6 6-6 6" />
    </Base>
  );
}

export function IconExternal(props) {
  return (
    <Base {...props}>
      <path d="M14 4h6v6" />
      <path d="M20 4L11 13" />
      <path d="M19 14v4.5A1.5 1.5 0 0 1 17.5 20h-11A1.5 1.5 0 0 1 5 18.5v-11A1.5 1.5 0 0 1 6.5 6H11" />
    </Base>
  );
}

export function IconShieldCheck(props) {
  return (
    <Base {...props}>
      <path d="M12 3l7 3v5.5c0 4.6-3 7.9-7 9.5-4-1.6-7-4.9-7-9.5V6z" />
      <path d="M9.2 12l2 2 3.6-4" />
    </Base>
  );
}

export function IconAlertTriangle(props) {
  return (
    <Base {...props}>
      <path d="M12 4L2.8 19.2a1.2 1.2 0 0 0 1 1.8h16.4a1.2 1.2 0 0 0 1-1.8L12 4z" />
      <path d="M12 10v4" />
      <path d="M12 17.2v.1" />
    </Base>
  );
}

export function IconAlertCircle(props) {
  return (
    <Base {...props}>
      <circle cx="12" cy="12" r="8.6" />
      <path d="M12 8v5" />
      <path d="M12 16.2v.1" />
    </Base>
  );
}

export function IconCheckCircle(props) {
  return (
    <Base {...props}>
      <circle cx="12" cy="12" r="8.6" />
      <path d="M8.4 12.2l2.4 2.4 4.8-5" />
    </Base>
  );
}

export function IconXCircle(props) {
  return (
    <Base {...props}>
      <circle cx="12" cy="12" r="8.6" />
      <path d="M9.2 9.2l5.6 5.6M14.8 9.2l-5.6 5.6" />
    </Base>
  );
}

export function IconSignal(props) {
  return (
    <Base {...props}>
      <path d="M12 12h.01" />
      <path d="M15.5 8.5a5 5 0 0 1 0 7" />
      <path d="M8.5 15.5a5 5 0 0 1 0-7" />
      <path d="M18.5 5.5a9.2 9.2 0 0 1 0 13" />
      <path d="M5.5 18.5a9.2 9.2 0 0 1 0-13" />
    </Base>
  );
}

export function IconLock(props) {
  return (
    <Base {...props}>
      <rect x="5" y="10.5" width="14" height="9.5" rx="2" />
      <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
    </Base>
  );
}

export function IconFolder(props) {
  return (
    <Base {...props}>
      <path d="M3.5 7A1.5 1.5 0 0 1 5 5.5h4l2 2.5h8A1.5 1.5 0 0 1 20.5 9.5V17A1.5 1.5 0 0 1 19 18.5H5A1.5 1.5 0 0 1 3.5 17V7z" />
    </Base>
  );
}

export function IconInfo(props) {
  return (
    <Base {...props}>
      <circle cx="12" cy="12" r="8.6" />
      <path d="M12 11v5" />
      <path d="M12 8v.1" />
    </Base>
  );
}

export function IconSearch(props) {
  return (
    <Base {...props}>
      <circle cx="11" cy="11" r="6.5" />
      <path d="M16 16l4.5 4.5" />
    </Base>
  );
}

export function IconClock(props) {
  return (
    <Base {...props}>
      <circle cx="12" cy="12" r="8.6" />
      <path d="M12 7.5V12l3 2" />
    </Base>
  );
}

export function IconX(props) {
  return (
    <Base {...props}>
      <path d="M6 6l12 12M18 6L6 18" />
    </Base>
  );
}

export function IconLoader(props) {
  return (
    <Base {...props}>
      <path d="M12 3v3.5" />
      <path d="M12 17.5V21" />
      <path d="M3 12h3.5" />
      <path d="M17.5 12H21" />
      <path d="M5.6 5.6l2.5 2.5" />
      <path d="M15.9 15.9l2.5 2.5" />
      <path d="M18.4 5.6l-2.5 2.5" />
      <path d="M8.1 15.9l-2.5 2.5" />
    </Base>
  );
}
