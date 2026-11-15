import { ResetForm } from '@/components/identity-forms';
export default function Reset() {
  return (
    <section className="panel">
      <h1>Set a new password</h1>
      <ResetForm complete />
    </section>
  );
}
