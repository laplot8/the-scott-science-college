import Link from 'next/link';

export default function Forbidden() {
  return (
    <section className="panel">
      <p className="eyebrow">ACCESS RESTRICTED</p>
      <h1>You do not have access</h1>
      <p>
        Your current account role does not have authorization to view this page or perform this
        action. If you believe this is an error, please contact your college administrator.
      </p>
      <div className="actions" style={{ marginTop: '16px', display: 'flex', gap: '10px' }}>
        <Link className="button" href="/dashboard">
          Return to Dashboard
        </Link>
        <Link className="button secondary" href="/account">
          Account &amp; security
        </Link>
      </div>
    </section>
  );
}
