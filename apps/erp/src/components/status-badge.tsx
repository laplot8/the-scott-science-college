export function StatusBadge({ value }: { value: string }) {
  const tone = /^(Active|Approved|Published|Completed|Paid|Clean|Resolved)$/.test(value)
    ? 'positive'
    : /^(Archived|Inactive|Rejected|Failed|Void|Expired|Reversed|Blocked)$/.test(value)
      ? 'negative'
      : 'pending';
  return <span className={`state-badge state-${tone}`}>{value}</span>;
}
