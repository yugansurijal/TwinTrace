export default function PageHeader({
  overline,
  title,
  intro,
  actions,
  back,
  children
}) {
  return (
    <header className="page-header-wrap">
      {back}
      <div className="page-header">
        <div>
          {overline && <span className="overline">{overline}</span>}
          <h1>{title}</h1>
          {intro && <p className="page-intro">{intro}</p>}
          {children}
        </div>
        {actions && <div className="page-header-actions">{actions}</div>}
      </div>
    </header>
  );
}
