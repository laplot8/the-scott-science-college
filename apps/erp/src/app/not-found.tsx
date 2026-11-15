import Link from 'next/link';
export default function NotFound() {
  return (
    <section className="panel">
      <p className="eyebrow">404</p>
      <h1>Page not found</h1>
      <p>Check the address or return to your ERP workspace.</p>
      <Link className="button" href="/">
        Return to workspace
      </Link>
    </section>
  );
}
