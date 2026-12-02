import Link from 'next/link';

export default function Home() {
  return (
    <section className="panel">
      <h1>Scott College workspace</h1>
      <div className="actions">
        <Link className="button" href="/sign-in">
          Sign in
        </Link>
      </div>
    </section>
  );
}
