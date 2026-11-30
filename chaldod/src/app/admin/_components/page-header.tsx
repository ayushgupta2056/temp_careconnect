/** Page title row used by every admin page. */
export function PageHeader({ title, kicker, children }: { title: React.ReactNode; kicker?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {kicker && <div className="mb-1 text-sm font-bold uppercase tracking-widest text-muted-foreground">{kicker}</div>}
        <h1 className="text-5xl sm:text-6xl">{title}</h1>
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}
