'use client';
import { PageFailure } from '@/components/ui/page-failure';
export default function ErrorPage({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return <PageFailure retry={retry} digest={error?.digest} />;
}
