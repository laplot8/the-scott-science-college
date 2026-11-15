// Small native SVG UI symbols; no new dependency or replacement brand artwork.
const shapes: Record<string, string> = {
  '/dashboard': 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  '/assistant': 'M5 5h14v11H9l-4 4z M9 9h6 M9 12h4',
  '/reports': 'M6 3h8l4 4v14H6z M14 3v5h4 M9 12h6 M9 16h6',
  '/registry': 'M4 4h16v16H4z M8 4v16 M11 8h6 M11 12h6 M11 16h4',
  '/academics': 'M22 10v6M2 10l10-5 10 5-10 5z M6 12v5c3 3 9 3 12 0v-5',
  '/timetable': 'M4 5h16v15H4z M8 3v4 M16 3v4 M4 10h16 M8 14h2 M14 14h2',
  '/attendance': 'M5 4h14v17H5z M9 2h6v4H9z M8 13l3 3 5-6',
  '/learning': 'M3 4h7l2 2 2-2h7v15h-7l-2 2-2-2H3z M12 6v15',
  '/assessments': 'M5 3h14v18H5z M8 8h3 M8 12h3 M8 16h3 M14 12l2 2 3-4',
  '/communications': 'M3 5h18v14H3z M3 5l9 7 9-7',
  '/fees': 'M6 3h12v18l-3-2-3 2-3-2-3 2z M9 8h6 M9 12h6 M9 16h3',
  '/payroll': 'M3 6h18v14H3z M3 10h18 M15 15h3 M7 6V3h10v3',
  '/account': 'M12 3l8 3v6c0 5-8 9-8 9s-8-4-8-9V6z M8 12l3 3 5-6',
  '/accounts': 'M16 21v-2c0-3-8-3-8 0v2 M8 8a4 4 0 1 0 8 0a4 4 0 1 0-8 0 M19 11v6 M16 14h6',
  menu: 'M4 6h16 M4 12h16 M4 18h16',
  close: 'M6 6l12 12 M18 6L6 18',
  back: 'M19 12H5 M12 19l-7-7 7-7',
};
export function WorkspaceIcon({
  href,
  size = 18,
  className = 'workspace-icon',
}: {
  href: string;
  size?: number;
  className?: string;
}) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={shapes[href] ?? shapes['/dashboard']} />
    </svg>
  );
}
