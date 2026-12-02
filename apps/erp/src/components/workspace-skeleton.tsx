export function WorkspaceSkeleton({ label = 'Loading your workspace' }: { label?: string }) {
  return (
    <div className="workspace-skeleton" role="status">
      <p>{label}…</p>
      <div className="workspace-skeleton-bars" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
    </div>
  );
}
