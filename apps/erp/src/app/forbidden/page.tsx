import Link from 'next/link';

export default function Forbidden() {
  return (
    <section className="panel">
      <h1>You do not have access</h1>
      <p>Contact the college office if you need access to this page.</p>
      <div className="actions" style={{ marginTop: '16px', display: 'flex', gap: '10px' }}>
        <Link className="button" href="/dashboard">
          Back to Home
        </Link>
        <Link className="button secondary" href="/account">
          My account
        </Link>
      </div>
    </section>
  );
}
