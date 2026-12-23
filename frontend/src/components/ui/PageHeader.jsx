/** Eyebrow, serif title, one line of context and an optional action. */
export default function PageHeader({ eyebrow, title, children, action }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="font-display text-4xl font-bold text-navy-900">{title}</h1>
        {children && <p className="text-sm text-muted">{children}</p>}
      </div>
      {action}
    </div>
  );
}
