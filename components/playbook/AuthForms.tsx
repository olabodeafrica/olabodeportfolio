'use client';
import Link from 'next/link';
import { useActionState, useState } from 'react';
import { joinWaitlistAction, loginLinkAction, loginPasswordAction, registerAction, verifyCodeAction, type FormState } from '@/app/2027/actions';
import { SELAR_URL } from '@/lib/playbook-config';

const initial: FormState = {};

function Hidden() {
  // Honeypot: real people never see or fill this.
  return <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="pb-hp" />;
}

function Error({ message }: { message?: string }) {
  return message ? <p className="pb-error" role="alert">{message}</p> : null;
}

function CheckEmail({ email, what, next, retryHref }: { email?: string; what: string; next?: string; retryHref: string }) {
  const [state, action, pending] = useActionState(verifyCodeAction, initial);
  return (
    <div className="pb-notice" role="status">
      <h2>Check your email</h2>
      <p>
        We have sent a {what} email{email ? <> to <strong>{email}</strong></> : null}. Tap the button inside, or type the code
        below. It can take a minute, and it may land in spam or Promotions.
      </p>
      <form action={action} className="pb-form pb-code">
        <input type="hidden" name="email" value={email ?? ''} />
        <input type="hidden" name="next" value={next ?? ''} />
        {state.error && <p className="pb-error" role="alert">{state.error}</p>}
        <label>Code from the email
          <input name="code" inputMode="numeric" pattern="[0-9]*" maxLength={10} autoComplete="one-time-code" placeholder="Type the code" required />
        </label>
        <button className="pb-btn pb-btn--primary" disabled={pending}>{pending ? 'Checking…' : 'Sign in with the code'}</button>
      </form>
      <p className="pb-fine">Nothing arrived? <Link href={retryHref}>Send it again</Link>.</p>
    </div>
  );
}

export function RegisterForm({ defaultEmail }: { defaultEmail?: string }) {
  const [state, action, pending] = useActionState(registerAction, initial);
  if (state.sent) return <CheckEmail email={state.email} what="sign-in" next={state.next} retryHref={`/2027/register?email=${encodeURIComponent(state.email ?? '')}`} />;
  return (
    <form action={action} className="pb-form" noValidate>
      <Error message={state.error} />
      <label>First name
        <input name="name" autoComplete="given-name" required maxLength={80} />
      </label>
      <label>Email you used to buy
        <input name="email" type="email" inputMode="email" autoComplete="email" required defaultValue={state.email ?? defaultEmail} />
      </label>
      <details className="pb-more">
        <summary>I have an order code instead</summary>
        <label>Order code (for example PLAY-7K2F-9QX4)
          <input name="code" autoCapitalize="characters" autoComplete="off" spellCheck={false} maxLength={40} />
        </label>
      </details>
      <label className="pb-check">
        <input type="checkbox" name="consent" />
        <span>Email me a weekly reset reminder. I can change the day or stop any time in Settings.</span>
      </label>
      <Hidden />
      <button className="pb-btn pb-btn--primary" disabled={pending}>{pending ? 'Checking…' : 'Activate my dashboard'}</button>
      <p className="pb-fine">
        We use your details only to run your dashboard. <Link href="/2027/privacy">Privacy notice</Link>.
        Already activated? <Link href="/2027/login">Sign in</Link>.
      </p>
    </form>
  );
}

export function LoginForm({ next }: { next?: string }) {
  const [mode, setMode] = useState<'link' | 'password'>('link');
  const [linkState, linkAction, linkPending] = useActionState(loginLinkAction, initial);
  const [pwState, pwAction, pwPending] = useActionState(loginPasswordAction, initial);

  if (mode === 'link' && linkState.sent) return <CheckEmail email={linkState.email} what="sign-in" next={linkState.next} retryHref="/2027/login" />;
  return (
    <>
      {mode === 'link' ? (
        <form action={linkAction} className="pb-form" noValidate>
          <input type="hidden" name="next" value={next ?? ''} />
          <Error message={linkState.error} />
          <label>Email
            <input name="email" type="email" inputMode="email" autoComplete="email" required defaultValue={linkState.email} />
          </label>
          <button className="pb-btn pb-btn--primary" disabled={linkPending}>{linkPending ? 'Sending…' : 'Email me a sign-in link'}</button>
        </form>
      ) : (
        <form action={pwAction} className="pb-form" noValidate>
          <input type="hidden" name="next" value={next ?? ''} />
          <Error message={pwState.error} />
          <label>Email
            <input name="email" type="email" inputMode="email" autoComplete="email" required defaultValue={pwState.email} />
          </label>
          <label>Password
            <input name="password" type="password" autoComplete="current-password" required />
          </label>
          <button className="pb-btn pb-btn--primary" disabled={pwPending}>{pwPending ? 'Signing in…' : 'Sign in'}</button>
        </form>
      )}
      <p className="pb-fine">
        <button type="button" className="pb-linkbtn" onClick={() => setMode(mode === 'link' ? 'password' : 'link')}>
          {mode === 'link' ? 'Use a password instead' : 'Use an email link instead'}
        </button>
        {' · '}<Link href="/2027/register">Activate a new purchase</Link>
      </p>
    </>
  );
}

export function WaitlistForm({ defaultEmail }: { defaultEmail?: string }) {
  const [state, action, pending] = useActionState(joinWaitlistAction, initial);
  if (state.ok) {
    return (
      <div className="pb-notice" role="status">
        <h2>You are on the list</h2>
        <p>Thank you. If you bought the Playbook with a different email, <Link href="/2027/register">try that one</Link>.</p>
      </div>
    );
  }
  return (
    <form action={action} className="pb-form" noValidate>
      <Error message={state.error} />
      <label>Email
        <input name="email" type="email" inputMode="email" autoComplete="email" required defaultValue={state.email ?? defaultEmail} />
      </label>
      <Hidden />
      <button className="pb-btn" disabled={pending}>{pending ? 'Saving…' : 'Keep me posted'}</button>
      <p className="pb-fine">One-off updates about the Playbook only. No spam.</p>
    </form>
  );
}

export function BuyLink() {
  return <a className="pb-btn pb-btn--primary" href={SELAR_URL} target="_blank" rel="noopener noreferrer">Get the Playbook on Selar</a>;
}
