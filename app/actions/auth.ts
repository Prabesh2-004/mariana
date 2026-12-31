'use server';
import { createHash } from 'node:crypto';
import { headers } from 'next/headers';
import { Resend } from 'resend';
import { admin, currentUser, userDb } from '@/lib/server/db';
import { Say, limit, must, run, text } from '@/lib/server/act';

const hash = (s: string) => createHash('sha256').update(s).digest('hex').slice(0, 24);
const cleanEmail = (v: string) => { const e = String(v ?? '').trim().toLowerCase(); if (e.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e)) throw new Say('Enter a valid email address.'); return e; };
const SLOW = 'Too many tries. Please wait ten minutes and try again.';

const WRONG = 'Wrong email or password. If you joined earlier with an email code, choose Forgot password to set one.';
const fromIp = async () => hash((await headers()).get('x-forwarded-for')?.split(',')[0].trim() || 'local');
const ipMax = (n: number) => (process.env.NODE_ENV === 'production' ? n : 500);
/* Not trimmed, because a space can be part of a password. Supabase reads at most 72 bytes. */
const newPassword = (v: unknown) => {
  const s = typeof v === 'string' ? v : '';
  if (s.length < 8) throw new Say('Your password needs at least 8 characters.');
  if (Buffer.byteLength(s) > 72) throw new Say('That password is too long. Please use a shorter one.');
  return s;
};
const WEAK = 'That password is too easy to guess. Please choose another one.';

/* A handle made from the name. People can change it later in Edit profile. */
async function addProfile(id: string, name: string) {
  const slug = name.normalize('NFKD').toLowerCase().replace(/[^a-z0-9\s.]/g, '').trim().replace(/[\s.]+/g, '.').slice(0, 14).replace(/^\.|\.$/g, '');
  for (let i = 0; i < 6; i++) {
    const handle = i === 0 && slug.length >= 3 ? slug : `${slug || 'user'}.${Math.random().toString(36).slice(2, 7).padEnd(5, '0')}`;
    const { error } = await admin.from('profiles').insert({ id, name, handle });
    if (error?.code === '23505' && error.message.includes('handle')) continue;
    if (error && error.code !== '23505') throw new Error(error.message);
    must(await admin.from('profile_private').upsert({ user_id: id }, { onConflict: 'user_id', ignoreDuplicates: true }));
    return;
  }
  throw new Error('No free handle found');
}

export async function register(d: { name: string; email: string; password: string }) {
  return run(async () => {
    const name = text(d.name, 'Your name', 2, 40), email = cleanEmail(d.email), password = newPassword(d.password);
    await limit(`join-ip:${await fromIp()}`, ipMax(20), 3600, 'Too many new accounts from here. Please try again later.');
    const made = await admin.auth.admin.createUser({ email, password, email_confirm: true });
    if (made.error?.code === 'email_exists') throw new Say('That email already has an account. Log in instead.');
    if (made.error?.code === 'weak_password') throw new Say(WEAK);
    if (made.error || !made.data.user) throw new Error(made.error?.message ?? 'No user was made');
    // Never leave half an account behind, or the email could not be used again.
    try { await addProfile(made.data.user.id, name); } catch (e) { await admin.auth.admin.deleteUser(made.data.user.id); throw e; }
    const { error } = await (await userDb()).auth.signInWithPassword({ email, password });
    if (error) throw new Say('Your account is ready. Please log in.');
    return {};
  });
}
export async function signIn(emailIn: string, password: string) {
  return run(async () => {
    const email = cleanEmail(emailIn);
    if (typeof password !== 'string' || !password) throw new Say('Enter your password.');
    await limit(`login-ip:${await fromIp()}`, ipMax(60), 600, SLOW);
    await limit(`login:${hash(email)}`, 10, 600, SLOW);
    const { data, error } = await (await userDb()).auth.signInWithPassword({ email, password });
    if (error?.code === 'invalid_credentials') throw new Say(WRONG);
    if (error || !data.user) throw new Error(error?.message ?? 'No user');
    return { ready: await hasProfile(data.user.id) };
  });
}
const hasProfile = async (id: string) => !!(await admin.from('profiles').select('id').eq('id', id).maybeSingle()).data;

/* Forgot password: Supabase makes a one-time code, Resend delivers it. */
export async function sendReset(emailIn: string) {
  return run(async () => {
    const email = cleanEmail(emailIn);
    if (process.env.NODE_ENV === 'production' && !process.env.RESEND_API_KEY) { console.error('RESEND_API_KEY is not set'); throw new Say('Email is not set up on this site yet.'); }
    await limit(`code:${hash(email)}`, 4, 600, SLOW);
    await limit(`code-ip:${await fromIp()}`, ipMax(20), 600, SLOW);
    const { data, error } = await admin.auth.admin.generateLink({ type: 'recovery', email });
    if (error?.code === 'user_not_found') throw new Say('No account uses that email. Check it, or create an account.');
    if (error) throw new Error(error.message);
    const code = data.properties.email_otp;
    if (!process.env.RESEND_API_KEY) { console.log(`[dev only] Password code for ${email}: ${code}`); return { digits: code.length }; }
    const sent = await new Resend(process.env.RESEND_API_KEY).emails.send({
      from: process.env.RESEND_FROM!, to: email, subject: `${code} is your MARIANA password code`,
      text: `Your MARIANA code to set a new password is ${code}.\n\nIt works once and expires soon. If you did not ask for it, ignore this email. Never share this code with anyone.`,
      html: `<div style="font-family:system-ui,sans-serif;max-width:440px;margin:0 auto;padding:28px;color:#0d2329"><p style="font-size:20px;font-weight:700;color:#0a4a57;margin:0 0 20px">MARIANA</p><p style="font-size:16px;margin:0 0 14px">Your code to set a new password is</p><p style="font-size:34px;font-weight:700;letter-spacing:8px;background:#e9f0f2;border-radius:14px;padding:18px;text-align:center;margin:0 0 18px">${code}</p><p style="font-size:14px;color:#4f656c;margin:0">It works once and expires soon. If you did not ask for it, ignore this email. Never share this code with anyone.</p></div>`,
    });
    if (sent.error) { console.error('Resend', sent.error); throw new Say('We could not send the email. Please try again in a minute.'); }
    return { digits: code.length };
  });
}
export async function resetPassword(emailIn: string, code: string, passwordIn: string) {
  return run(async () => {
    const email = cleanEmail(emailIn), token = String(code ?? '').replace(/\D/g, ''), password = newPassword(passwordIn);
    if (token.length < 6) throw new Say('Enter the whole code from your email.');
    await limit(`try:${hash(email)}`, 8, 600, SLOW);
    const db = await userDb(), { data, error } = await db.auth.verifyOtp({ email, token, type: 'recovery' });
    if (error || !data.user) throw new Say('That code is wrong or has expired.');
    const set = await admin.auth.admin.updateUserById(data.user.id, { password });
    if (set.error) { await db.auth.signOut({ scope: 'local' }); if (set.error.code === 'weak_password') throw new Say(`${WEAK} You will need a new code.`); throw new Error(set.error.message); }
    // Changing the password ends the session the code opened, so start a new one.
    const again = await db.auth.signInWithPassword({ email, password });
    if (again.error) throw new Say('Your new password is saved. Please log in with it.');
    // Whoever else was signed in with the old password is signed out.
    const out = await db.auth.signOut({ scope: 'others' }); if (out.error) console.error('Sign out others', out.error);
    return { ready: await hasProfile(data.user.id) };
  });
}
/* For an account that never finished signing up. */
export async function createProfile(nameIn: string) {
  return run(async () => {
    const u = await currentUser();
    if (!u) throw new Say('Please sign in again.');
    await addProfile(u.id, text(nameIn, 'Your name', 2, 40));
    return {};
  });
}
export async function signOut() { await (await userDb()).auth.signOut({ scope: 'local' }); }
