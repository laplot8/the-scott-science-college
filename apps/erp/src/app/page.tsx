import Link from 'next/link';
export default function Home() {
  return (
    <section className="panel">
      <p className="eyebrow">ERP FOUNDATION</p>
      <h1>A separate workspace for college operations.</h1>
      <p>
        The local application and isolated infrastructure are ready for identity development.
        Academic and financial modules are not implemented.
      </p>
      <Link className="button" href="/api/health">
        Check local readiness
      </Link>
    </section>
  );
}
