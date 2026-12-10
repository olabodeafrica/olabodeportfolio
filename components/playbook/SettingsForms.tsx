'use client';
import { useActionState, useMemo } from 'react';
import { deleteAccountAction, saveSettingsAction, setPasswordAction, type SettingsState } from '@/app/2027/(app)/settings/actions';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const CURRENCIES = ['NGN', 'USD', 'GBP', 'EUR', 'GHS', 'KES', 'ZAR', 'CAD', 'AUD', 'AED'];
const init: SettingsState = {};

function Msg({ s, ok }: { s: SettingsState; ok: string }) {
  if (s.error) return <p className="pb-error" role="alert">{s.error}</p>;
  return s.ok ? <p className="pb-notice" role="status">{ok}</p> : null;
}

export type SettingsValues = { name: string; word: string; day: number; time: string; timezone: string; currency: string; enabled: boolean };

export function PreferencesForm({ v }: { v: SettingsValues }) {
  const [s, action, pending] = useActionState(saveSettingsAction, init);
  const zones = useMemo(() => {
    try { const z = (Intl as unknown as { supportedValuesOf: (k: string) => string[] }).supportedValuesOf('timeZone'); return z.includes(v.timezone) ? z : [v.timezone, ...z]; }
    catch { return [v.timezone, 'Africa/Lagos', 'UTC']; }
  }, [v.timezone]);
  return (
    <form action={action} className="pb-form">
      <Msg s={s} ok="Saved." />
      <label>First name<input name="name" defaultValue={v.name} maxLength={80} autoComplete="given-name" /></label>
      <label>My word for 2027<input name="word" defaultValue={v.word} maxLength={40} /></label>
      <label>Currency for money figures
        <select name="currency" defaultValue={v.currency}>{CURRENCIES.map(c => <option key={c}>{c}</option>)}</select>
      </label>
      <label>Reminder day
        <select name="day" defaultValue={v.day}>{DAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}</select>
      </label>
      <label>Reminder time<input type="time" name="time" defaultValue={v.time} /></label>
      <label>Time zone
        <select name="timezone" defaultValue={v.timezone}>{zones.map(z => <option key={z}>{z}</option>)}</select>
      </label>
      <label className="pb-check">
        <input type="checkbox" name="enabled" defaultChecked={v.enabled} />
        <span>Email me a weekly reset reminder</span>
      </label>
      <button className="pb-btn pb-btn--ink" disabled={pending}>{pending ? 'Saving…' : 'Save settings'}</button>
    </form>
  );
}

export function PasswordForm() {
  const [s, action, pending] = useActionState(setPasswordAction, init);
  return (
    <form action={action} className="pb-form">
      <Msg s={s} ok="Password set. You can now sign in with it." />
      <label>New password (8 or more characters)<input type="password" name="password" autoComplete="new-password" minLength={8} /></label>
      <button className="pb-btn" disabled={pending}>{pending ? 'Saving…' : 'Set password'}</button>
    </form>
  );
}

export function DeleteForm() {
  const [s, action, pending] = useActionState(deleteAccountAction, init);
  return (
    <form action={action} className="pb-form pb-danger">
      <Msg s={s} ok="" />
      <p>This permanently deletes your account, goals, habits and every check-in. It cannot be undone.</p>
      <label>Type DELETE to confirm<input name="confirm" autoComplete="off" /></label>
      <button className="pb-btn pb-btn--danger" disabled={pending}>{pending ? 'Deleting…' : 'Delete my account'}</button>
    </form>
  );
}
