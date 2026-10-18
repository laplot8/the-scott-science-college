'use client';
import './site.css';
import { PageFailure } from '@/components/ui/page-failure';
export default function GlobalError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return (
    <html lang="en">
      <body>
        <main>
          <PageFailure global retry={retry} digest={error?.digest} />
        </main>
      </body>
    </html>
  );
}
