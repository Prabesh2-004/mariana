'use client';
import { useEffect, useId, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { Btn, Field, Form, Icon, Logo } from './ui';
import { createProfile, register, resetPassword, sendReset, signIn, signOut } from '@/app/actions/auth';
import { db } from '@/lib/supabase';

/* Someone already signed in goes straight to the app. Without a profile yet, they finish that first. */
function useSignedIn(noProfile?: () => void) {
  useEffect(() => { void (async () => {
    const { data: { session } } = await db.auth.getSession();
    if (!session) return;
    const { data, error } = await db.from('profiles').select('id').eq('id', session.user.id).maybeSingle();
    if (data) return window.location.replace('/home');
    if (error) return;
    if ((await db.auth.getUser()).error) return void db.auth.signOut({ scope: 'local' }); // the account is gone
    if (noProfile) noProfile(); else window.location.replace('/login');
  })().catch(() => {}); }, []); // eslint-disable-line
}

/* One full page: logo and name first, then the step. */
const Entry = ({ children, first, back }: { children: ReactNode; first?: boolean; back?: ReactNode }) => <div id="app" className="bare"><main className={`welcome ${first ? 'first' : ''}`}><div className="ebody">{back}
  <div className="ebrand"><Logo s={first ? 80 : 56} />{first ? <h1>MARIANA</h1> : <b>MARIANA</b>}</div>{children}</div>
  <p className="fine">By continuing you agree to how we handle your data. <Link className="link" href="/privacy">Read about privacy</Link></p></main></div>;

export function Welcome() { useSignedIn(); return <Entry first><p className="tagline">Your people and your business, in one place</p><div className="stack"><Btn go="/login">Log in</Btn><Btn go="/register" c="ghost">Create account</Btn></div></Entry>; }

const BackTo = ({ go, onClick }: { go?: string; onClick?: () => void }) => go ? <Link href={go} className="iconbtn" aria-label="Back"><Icon n="arrow-left" /></Link> : <button type="button" className="iconbtn" aria-label="Back" onClick={onClick}><Icon n="arrow-left" /></button>;
const enter = () => { sessionStorage.removeItem('depth'); window.location.replace('/home'); };
const Email = ({ value }: { value?: string }) => <Field label="Email" name="email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" defaultValue={value} placeholder="you@example.com" />;
function Password({ fresh, label = 'Password' }: { fresh?: boolean; label?: string }) {
  const id = useId(), [show, setShow] = useState(false);
  return <div className="field"><label htmlFor={id}>{label}</label><div className="pass-in"><input id={id} name="password" type={show ? 'text' : 'password'} autoComplete={fresh ? 'new-password' : 'current-password'} autoCapitalize="none" spellCheck={false} /><button type="button" className="link" aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow(!show)}>{show ? 'Hide' : 'Show'}</button></div>{fresh && <small>At least 8 characters.</small>}</div>;
}

export function Register() { useSignedIn(); return <Entry back={<BackTo go="/" />}><h1>Create your account</h1><p className="lead">You can open a business later from the Menu.</p>
  <Form save="Create account" onSave={async (d) => { const r = await register({ name: d.name, email: d.email, password: d.password }); if (!r.ok) return r.error; enter(); }}>
    <Field label="Full name" name="name" maxLength={40} autoComplete="name" /><Email /><Password fresh /></Form>
  <p className="alt">Already have an account? <Link className="link" href="/login">Log in</Link></p></Entry>; }

/* Log in with a password. Forgot password sends a code by email and sets a new one. */
export function Login() {
  const [step, setStep] = useState<'login' | 'forgot' | 'code' | 'profile'>('login'), [email, setEmail] = useState(''), [digits, setDigits] = useState(6), [sent, setSent] = useState('');
  useSignedIn(() => setStep('profile'));
  const done = (ready: boolean) => { if (ready) enter(); else setStep('profile'); };
  if (step === 'profile') return <Entry><h1>What is your name?</h1><p className="lead">One last thing before you start.</p>
    <Form key="p" save="Continue" onSave={async (d) => { const r = await createProfile(d.name); if (!r.ok) return r.error; enter(); }}><Field label="Full name" name="name" maxLength={40} autoComplete="name" autoFocus /></Form>
    <p className="alt"><button type="button" className="link" onClick={async () => { await signOut(); window.location.replace('/'); }}>Use another email</button></p></Entry>;
  if (step === 'code') return <Entry back={<BackTo onClick={() => setStep('forgot')} />}><h1>Set a new password</h1><p className="lead">We sent a {digits}-digit code to <b>{email}</b>. Check spam if you cannot see it.</p>
    <Form key="c" save="Save and log in" onSave={async (d) => { const r = await resetPassword(email, d.code, d.password); if (!r.ok) return r.error; done(r.data.ready); }}>
      <Field label="Code" name="code" className="codebox" inputMode="numeric" autoComplete="one-time-code" maxLength={digits} placeholder={'0'.repeat(digits)} autoFocus /><Password fresh label="New password" /></Form>
    <p className="alt"><button type="button" className="link" onClick={async () => { const r = await sendReset(email); setSent(r.ok ? 'A new code is on its way. The old one no longer works.' : r.error); }}>Send a new code</button></p>{sent && <p role="status">{sent}</p>}</Entry>;
  if (step === 'forgot') return <Entry back={<BackTo onClick={() => setStep('login')} />}><h1>Forgot your password?</h1><p className="lead">We will email you a code to set a new one.</p>
    <Form key="f" save="Send code" onSave={async (d) => { const r = await sendReset(d.email); if (!r.ok) return r.error; setEmail(d.email.trim()); setDigits(r.data.digits); setSent(''); setStep('code'); }}><Email value={email} /></Form></Entry>;
  return <Entry back={<BackTo go="/" />}><h1>Log in</h1>
    <Form key="l" save="Log in" onSave={async (d) => { setEmail(d.email.trim()); const r = await signIn(d.email, d.password); if (!r.ok) return r.error; done(r.data.ready); }}><Email value={email} /><Password /></Form>
    <p className="alt"><button type="button" className="link" onClick={() => setStep('forgot')}>Forgot password?</button></p><p className="alt">New here? <Link className="link" href="/register">Create an account</Link></p></Entry>;
}
