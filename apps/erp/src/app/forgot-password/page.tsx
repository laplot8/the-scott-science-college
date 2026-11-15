import { ResetForm } from '@/components/identity-forms';
export default function Forgot() {
  return (
    <section className="panel">
      <h1>Request a password reset</h1>
      <p>Messages are captured by the isolated local mail sink. No external email is sent.</p>
      <ResetForm />
    </section>
  );
}
