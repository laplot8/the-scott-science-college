import Link from 'next/link';
export function PrivacyLink() {
  return (
    <p className="privacy-notice-link">
      Read the <Link href="/privacy">website privacy notice</Link> before sharing information. Local
      draft status and institutional approval requirements are shown on that page.
    </p>
  );
}
