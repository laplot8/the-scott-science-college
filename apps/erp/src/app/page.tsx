import Link from 'next/link';

export default function Home() {
  return (
    <section className="panel">
      <p className="eyebrow">COLLEGE OPERATIONS</p>
      <h1>A dedicated workspace for college administration.</h1>
      <p>
        The Scott Science College private management portal provides dedicated role-based access for
        academic, administrative, and institutional operations.
      </p>
      <div className="actions">
        <Link className="button" href="/sign-in">
          Sign in to ERP
        </Link>
        <Link href="/api/health">System Status</Link>
      </div>
    </section>
  );
}
