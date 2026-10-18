import { Skeleton } from '@/components/ui/primitives';
export default function Loading() {
  return (
    <div className="shell page-content page-loading">
      <Skeleton label="Loading page" />
      <div className="grid-3 section">
        <Skeleton />
        <Skeleton />
        <Skeleton />
      </div>
    </div>
  );
}
