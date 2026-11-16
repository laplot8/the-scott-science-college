import { SignInForm } from '@/components/identity-forms';

export default function SignIn() {
  return (
    <section className="panel sign-in-panel">
      <p className="eyebrow">SCOTT SCIENCE COLLEGE</p>
      <h1>Sign in to Scott ERP</h1>
      <p className="sign-in-intro">
        Sign in to access your student, teacher, clerk, or principal workspace. Website studio
        credentials are separate.
      </p>
      <SignInForm />
    </section>
  );
}
