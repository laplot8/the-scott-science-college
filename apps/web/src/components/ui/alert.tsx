import type { ReactNode } from 'react';
export function Alert({
  title,
  tone = 'info',
  children,
}: {
  title: string;
  tone?: 'info' | 'success' | 'error' | 'warning' | 'pending';
  children: ReactNode;
}) {
  return (
    <div className={`notice alert-${tone}`} role={tone === 'error' ? 'alert' : 'status'}>
      <p>
        <strong>{title}</strong>
      </p>
      {children}
    </div>
  );
}
