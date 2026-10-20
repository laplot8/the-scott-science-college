import Link from 'next/link';
export default function Forbidden() {
  return (
    <section className="panel">
      <p className="eyebrow">ACCESS RESTRICTED</p>
      <h1>You do not have access</h1>
      <p>
        Your current permissions or verification state do not allow this action. Contact the
        authorized local account administrator if your access needs review.
      </p>
      <Link className="button" href="/account">
        Account & security
      </Link>
    </section>
  );
}
