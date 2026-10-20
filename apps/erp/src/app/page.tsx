import Link from 'next/link';
export default function Home() {
  return (
    <section className="panel">
      <p className="eyebrow">LOCAL ERP</p>
      <h1>A separate workspace for college operations.</h1>
      <p>
        The private application has its own authentication, permissions and local infrastructure.
        Registry and timetable workflows support synthetic local records. Attendance, results and
        financial modules follow their development phases.
      </p>
      <div className="actions">
        <Link className="button" href="/sign-in">
          Sign in to ERP
        </Link>
        <Link href="/api/health">Check local readiness</Link>
      </div>
    </section>
  );
}
