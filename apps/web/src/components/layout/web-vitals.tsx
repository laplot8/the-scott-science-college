'use client';
import { useReportWebVitals } from 'next/web-vitals';
const report: Parameters<typeof useReportWebVitals>[0] = (metric) => {
  window.dispatchEvent(
    new CustomEvent('scott:web-vital', {
      detail: { name: metric.name, value: metric.value, rating: metric.rating, id: metric.id },
    }),
  );
};
export function WebVitals() {
  useReportWebVitals(report);
  return null;
}
