import { SignInForm } from '@/components/identity-forms';
export default function SignIn() {
  return (
    <section className="panel">
      <p className="eyebrow">PRIVATE LOCAL ERP</p>
      <h1>Sign in to Scott ERP</h1>
      <p>Use your issued synthetic account. Website studio credentials are separate.</p>
      <SignInForm />
    </section>
  );
}
