import 'server-only';
import { admin, currentUser } from './db';

/* An error whose words are safe to show. Anything else is logged and hidden. */
export class Say extends Error {}
export type Result<T> = { ok: true; data: T } | { ok: false; error: string };

export async function run<T>(fn: () => Promise<T>): Promise<Result<T>> {
  try { return { ok: true, data: await fn() }; }
  catch (e) {
    if (e instanceof Say) return { ok: false, error: e.message };
    console.error(e);
    return { ok: false, error: 'Something went wrong. Please try again.' };
  }
}
/* Runs as the signed-in person who has finished setting up a profile. */
export const asMe = <T>(fn: (me: { id: string; name: string }) => Promise<T>) => run(async () => {
  const u = await currentUser();
  if (!u) throw new Say('Please sign in again.');
  const { data } = await admin.from('profiles').select('id,name').eq('id', u.id).maybeSingle();
  if (!data) throw new Say('Finish setting up your profile first.');
  return fn(data);
});

/* Unwrap a Supabase answer, or fail loudly. */
export function must<T>(r: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (r.error) throw new Error(r.error.message);
  return r.data as NonNullable<T>;
}
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const uuid = (v: unknown) => { if (typeof v !== 'string' || !UUID.test(v)) throw new Say('That item was not found.'); return v; };
export const text = (v: unknown, label: string, min: number, max: number) => {
  const s = typeof v === 'string' ? v.trim() : '';
  if (s.length < min) throw new Say(min > 1 ? `${label} needs at least ${min} characters.` : `${label} is missing.`);
  if (s.length > max) throw new Say(`${label} can have up to ${max} characters.`);
  return s;
};
export const whole = (v: unknown, label: string, min: number, max: number) => {
  const n = typeof v === 'number' ? v : typeof v === 'string' && /^\d+$/.test(v.trim()) ? Number(v) : NaN;
  if (!Number.isInteger(n) || n < min || n > max) throw new Say(`${label} must be a whole number from ${min.toLocaleString('en-IN')} to ${max.toLocaleString('en-IN')}.`);
  return n;
};
export const oneOf = <T extends string>(v: unknown, all: readonly T[], label: string): T => { if (!all.includes(v as T)) throw new Say(`Choose a valid ${label}.`); return v as T; };
export const HANDLE = /^[a-z0-9.]{3,20}$/;

/* Photos must come from our own Cloudinary account. */
export const photo = (v: unknown): string | null => {
  if (!v) return null;
  if (typeof v !== 'string' || v.length > 400 || !v.startsWith(`https://res.cloudinary.com/${process.env.CLOUDINARY_CLOUD_NAME}/image/upload/`)) throw new Say('That photo could not be used. Please upload it again.');
  return v;
};

export async function limit(key: string, max: number, secs: number, msg = 'You are going a little fast. Please wait a moment.') {
  if (must(await admin.rpc('hit_limit', { k: key, max_hits: max, secs }))) throw new Say(msg);
}
export async function myBusiness(me: string, id: unknown) {
  const { data } = await admin.from('businesses').select('*').eq('id', uuid(id)).eq('owner_id', me).maybeSingle();
  if (!data) throw new Say('You do not run that business.');
  return data;
}
export async function blockedBetween(a: string, b: string) {
  const { count } = await admin.from('blocks').select('*', { count: 'exact', head: true }).or(`and(blocker_id.eq.${a},blocked_id.eq.${b}),and(blocker_id.eq.${b},blocked_id.eq.${a})`);
  return !!count;
}

type Note = { user_id: string; business_id?: string | null; announcement_id?: string; icon: string; text: string; href: string; visible_at?: string };
/* pref: which of the person's notification switches decides. */
export async function notify(pref: 'messages' | 'pulse' | 'hubs' | 'megaphone' | 'orders', notes: Note[]) {
  if (!notes.length) return;
  const ids = [...new Set(notes.map((n) => n.user_id))], off = new Set<string>();
  for (let i = 0; i < ids.length; i += 200) {
    const rows = must(await admin.from('profile_private').select('user_id,notif').in('user_id', ids.slice(i, i + 200)));
    rows.forEach((r) => { if (r.notif?.[pref] === false) off.add(r.user_id); });
  }
  const send = notes.filter((n) => !off.has(n.user_id));
  for (let i = 0; i < send.length; i += 500) must(await admin.from('notifications').insert(send.slice(i, i + 500)).select('id'));
}
