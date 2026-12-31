/* Checks what a signed-in person can reach by talking to the database directly.
   Runs only against a local Supabase, because it creates and deletes accounts. */
import { existsSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
if (existsSync('.env.local')) process.loadEnvFile('.env.local');
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '', local = /127\.0\.0\.1|localhost/.test(url), o = { auth: { persistSession: false } };
const run = Math.random().toString(36).slice(2, 8), T: Record<string, { id: string; db: SupabaseClient }> = {};
let admin: SupabaseClient, biz: string, prod: string, chat: string, dm: string;
const must = ({ data, error }: any): any => { if (error) throw error; return data; };

describe.skipIf(!local)('direct database access', () => {
  beforeAll(async () => {
    admin = createClient(url, process.env.SUPABASE_SECRET_KEY!, o);
    for (const n of ['owner', 'buyer', 'other']) {
      const email = `${n}.${run}@test.example`, password = `pw-${run}-${n}`, u = must(await admin.auth.admin.createUser({ email, password, email_confirm: true })).user!, db = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, o);
      must(await db.auth.signInWithPassword({ email, password })); T[n] = { id: u.id, db };
      must(await admin.from('profiles').insert({ id: u.id, name: n, handle: `${n}.${run}`, discover: n !== 'buyer' }).select()); must(await admin.from('profile_private').insert({ user_id: u.id, phone: '9800000000' }).select());
    }
    biz = must(await admin.from('businesses').insert({ owner_id: T.owner.id, name: 'Test shop', handle: `s.${run}`, code: 'TS' }).select('id').single()).id;
    prod = must(await admin.from('products').insert({ business_id: biz, name: 'Shirt', price: 1000, stock: 12 }).select('id').single()).id;
    must(await admin.from('product_rules').insert({ product_id: prod, floor: 850 }).select()); must(await admin.from('twin_settings').upsert({ business_id: biz }).select()); must(await admin.from('faqs').insert({ business_id: biz, q: 'Secret?', a: 'Yes it is' }).select());
    chat = must(await admin.from('conversations').insert({ kind: 'shop', business_id: biz, customer_id: T.buyer.id }).select('id').single()).id;
    const [a, b] = [T.owner.id, T.other.id].sort(); dm = must(await admin.from('conversations').insert({ kind: 'direct', user_a: a, user_b: b }).select('id').single()).id;
    must(await admin.from('messages').insert([{ conv_id: chat, sender_id: T.buyer.id, text: 'hello' }, { conv_id: dm, sender_id: T.other.id, text: 'private' }]).select());
    must(await admin.from('docs').insert({ owner_id: T.owner.id, name: 'Lease' }).select());
  });
  afterAll(async () => { for (const u of Object.values(T)) await admin.auth.admin.deleteUser(u.id); });
  const rows = async (who: string, t: string) => (await T[who].db.from(t).select('*')).data ?? [];

  it('hides the lowest price, Twin settings and answers from customers', async () => { for (const t of ['product_rules', 'twin_settings', 'faqs', 'twin_activity', 'twin_drafts']) expect(await rows('buyer', t), t).toHaveLength(0); expect((await rows('owner', 'product_rules')).map((r) => r.floor)).toEqual([850]); });
  it('shows chats only to the people in them', async () => { const read = async (w: string) => (await rows(w, 'messages')).map((m) => m.text).sort(); expect(await read('buyer')).toEqual(['hello']); expect(await read('other')).toEqual(['private']); expect(await read('owner')).toEqual(['hello', 'private']); });
  it('keeps phone numbers, settings and files private', async () => { expect(await rows('other', 'profile_private')).toHaveLength(1); expect(await rows('other', 'docs')).toHaveLength(0); });
  it('hides people who turned off search, except from people they talk to', async () => { expect((await rows('other', 'profiles')).some((p) => p.id === T.buyer.id)).toBe(false); expect((await rows('owner', 'profiles')).some((p) => p.id === T.buyer.id)).toBe(true); });
  it('refuses every direct write', async () => {
    const d = T.buyer.db;
    for (const [t, row] of [['messages', { conv_id: chat, sender_id: T.owner.id, from_shop: true, text: 'fake' }], ['orders', { business_id: biz, code: 'X', customer_name: 'x', product_name: 'x', qty: 1, unit: 1, list: 1, status: 'confirmed' }], ['follows', { user_id: T.buyer.id, business_id: biz }], ['notifications', { user_id: T.owner.id, icon: 'x', text: 'x', href: '/' }]] as const) expect((await d.from(t).insert(row)).error, t).toBeTruthy();
    expect((await d.from('products').update({ price: 1 }).eq('id', prod)).error).toBeTruthy(); expect((await d.from('businesses').update({ owner_id: T.buyer.id }).eq('id', biz)).error).toBeTruthy(); expect((await d.from('profiles').delete().eq('id', T.other.id)).error).toBeTruthy();
  });
  it('refuses the server-only functions and tables', async () => { for (const [f, a] of [['create_order', { c: chat, pid: prod, n: 1, price: 1000, st: 'awaiting' }], ['settle_order', { oid: chat, yes: true, why: null }], ['hit_limit', { k: 'x', max_hits: 1, secs: 1 }]] as const) expect((await T.buyer.db.rpc(f, a)).error, f).toBeTruthy(); for (const t of ['reports', 'support_messages', 'rate_events']) expect((await T.buyer.db.from(t).select('*')).error, t).toBeTruthy(); });
  it('shows nothing to visitors who are not signed in', async () => { const v = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, o); for (const t of ['profiles', 'products', 'messages', 'businesses']) expect((await v.from(t).select('*')).data ?? [], t).toHaveLength(0); });
  it('does not give another shop\'s customer list away', async () => { expect((await T.buyer.db.rpc('chat_list', { b: biz })).data).toHaveLength(0); expect((await T.owner.db.rpc('chat_list', { b: biz })).data).toHaveLength(1); });
  it('stops an order under the lowest price or over the stock, even from the server', async () => { const go = (n: number, price: number) => admin.rpc('create_order', { c: chat, pid: prod, n, price, st: 'awaiting' }); expect((await go(1, 849)).error?.message).toContain('below_floor'); expect((await go(13, 1000)).error?.message).toContain('no_stock'); const { data } = await go(12, 850); expect(data.code).toMatch(/^TS-/);
    const both = await Promise.all([admin.rpc('settle_order', { oid: data.id, yes: true, why: null }), admin.rpc('settle_order', { oid: data.id, yes: true, why: null })]); expect(both.filter((x) => !x.error)).toHaveLength(1); expect(must(await admin.from('products').select('stock').eq('id', prod).single()).stock).toBe(0); });
  it('hides people from each other after a block', async () => { must(await admin.from('blocks').insert({ blocker_id: T.other.id, blocked_id: T.owner.id }).select()); expect((await rows('owner', 'profiles')).some((p) => p.id === T.other.id)).toBe(false); expect((await rows('other', 'businesses')).some((b) => b.id === biz)).toBe(false); });
});
