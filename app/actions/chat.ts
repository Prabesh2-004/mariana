'use server';
import { after } from 'next/server';
import { admin } from '@/lib/server/db';
import { Say, asMe, blockedBetween, limit, must, notify, oneOf, photo, text, uuid, whole } from '@/lib/server/act';
import { deliver, runTwin } from '@/lib/server/twin';
import type { Plan } from '@/lib/twin';
import { npr } from '@/lib/format';

type Conv = { id: string; kind: 'direct' | 'shop'; user_a: string; user_b: string; business_id: string; customer_id: string; product_id: string | null; variant: string | null; twin_paused: boolean; businesses: { id: string; owner_id: string; name: string; twin_on: boolean } | null };

/* Loads a chat and says which side the person is on. */
async function open(me: string, id: unknown) {
  const { data } = await admin.from('conversations').select('*, businesses(id,owner_id,name,twin_on)').eq('id', uuid(id)).maybeSingle();
  const c = data as Conv | null, owner = c?.businesses?.owner_id === me;
  if (!c || !(owner || [c.user_a, c.user_b, c.customer_id].includes(me))) throw new Say('That chat was not found.');
  const other = c.kind === 'direct' ? (c.user_a === me ? c.user_b : c.user_a) : owner ? c.customer_id : c.businesses!.owner_id;
  return { c, owner, other };
}

export async function startDirect(otherId: string) {
  return asMe(async (me) => {
    const other = uuid(otherId);
    if (other === me.id) throw new Say('That is you.');
    const { data: p } = await admin.from('profiles').select('id,discover').eq('id', other).maybeSingle();
    if (!p || await blockedBetween(me.id, other)) throw new Say('You cannot message this person.');
    const [user_a, user_b] = [me.id, other].sort();
    const old = await admin.from('conversations').select('id').eq('kind', 'direct').eq('user_a', user_a).eq('user_b', user_b).maybeSingle();
    if (old.data) return old.data.id as string;
    await limit(`newchat:${me.id}`, 20, 3600);
    const made = await admin.from('conversations').insert({ kind: 'direct', user_a, user_b }).select('id').single();
    if (made.error?.code === '23505') return must(await admin.from('conversations').select('id').eq('user_a', user_a).eq('user_b', user_b).single()).id as string;
    return must(made).id as string;
  });
}
/* Opens the one chat between me and a shop, with a product attached when there is one. */
export async function startShop(businessId: string, productId?: string, variant?: string) {
  return asMe(async (me) => {
    const { data: b } = await admin.from('businesses').select('id,owner_id').eq('id', uuid(businessId)).maybeSingle();
    if (!b || await blockedBetween(me.id, b.owner_id)) throw new Say('This shop is not available.');
    if (b.owner_id === me.id) throw new Say('This is your own shop. Customers will write to you here.');
    let c = (await admin.from('conversations').select('id').eq('business_id', b.id).eq('customer_id', me.id).maybeSingle()).data;
    if (!c) {
      await limit(`newchat:${me.id}`, 20, 3600);
      const made = await admin.from('conversations').insert({ kind: 'shop', business_id: b.id, customer_id: me.id }).select('id').single();
      c = made.error?.code === '23505' ? (await admin.from('conversations').select('id').eq('business_id', b.id).eq('customer_id', me.id).single()).data : must(made);
    }
    if (productId) {
      const { data: p } = await admin.from('products').select('id').eq('id', uuid(productId)).eq('business_id', b.id).maybeSingle();
      if (!p) throw new Say('That product is no longer for sale.');
      const v = String(variant ?? '').slice(0, 60);
      const { data: last } = await admin.from('messages').select('kind,data').eq('conv_id', c!.id).order('created_at', { ascending: false }).limit(1).maybeSingle();
      if (!(last?.kind === 'product' && last.data?.pid === p.id && last.data?.variant === v)) must(await admin.from('messages').insert({ conv_id: c!.id, sender_id: me.id, kind: 'product', data: { pid: p.id, variant: v } }).select('id'));
      must(await admin.from('conversations').update({ product_id: p.id, variant: v, neg: null }).eq('id', c!.id).select('id'));
    }
    return c!.id as string;
  });
}

type Outgoing = { kind: 'text' | 'product' | 'image' | 'voice' | 'doc' | 'place'; text?: string; pid?: string; variant?: string; url?: string; path?: string; secs?: number; doc?: string };
export async function sendMessage(convId: string, m: Outgoing) {
  return asMe(async (me) => {
    const { c, owner, other } = await open(me.id, convId);
    const [blocked] = await Promise.all([blockedBetween(me.id, other), limit(`msg:${me.id}`, 40, 60)]);
    if (blocked) throw new Say('You cannot send messages in this chat.');
    const kind = oneOf(m.kind, ['text', 'product', 'image', 'voice', 'doc', 'place'] as const, 'message');
    const row: { text: string; data: Record<string, unknown> } = { text: '', data: {} };
    if (kind === 'text' || kind === 'place') row.text = text(m.text, 'Your message', 1, kind === 'text' ? 2000 : 80);
    if (kind === 'image') { const url = photo(m.url); if (!url) throw new Say('Choose a photo first.'); row.data = { url }; }
    if (kind === 'voice') {
      if (typeof m.path !== 'string' || !m.path.startsWith(`${me.id}/`) || m.path.includes('..')) throw new Say('That recording could not be sent.');
      row.data = { path: m.path, secs: whole(Math.min(Math.max(1, Math.round(Number(m.secs) || 1)), 120), 'Length', 1, 120) };
    }
    if (kind === 'doc') {
      const { data: d } = await admin.from('docs').select('id,name').eq('id', uuid(m.doc)).eq('owner_id', me.id).maybeSingle();
      if (!d) throw new Say('That document was not found.');
      row.data = { doc: d.id, name: d.name };
    }
    if (kind === 'product') {
      const { data: p } = await admin.from('products').select('id,business_id').eq('id', uuid(m.pid)).eq('archived', false).maybeSingle();
      if (!p || (c.kind === 'shop' && p.business_id !== c.business_id)) throw new Say('That product is not from this shop.');
      row.data = { pid: p.id, variant: String(m.variant ?? '').slice(0, 60) };
    }
    const msg = must(await admin.from('messages').insert({ conv_id: c.id, sender_id: me.id, from_shop: owner, kind, ...row }).select('*').single());

    const patch: Record<string, unknown> = {};
    if (c.kind === 'shop') {
      patch.twin_for = null; // an owner's own message always wins over a Twin reply in progress
      if (kind === 'product' && !owner) Object.assign(patch, { product_id: m.pid, variant: row.data.variant, neg: null });
      const answer = !owner && kind === 'text' && c.businesses!.twin_on && !c.twin_paused;
      if (answer) { patch.twin_for = msg.id; after(() => runTwin(c.id, msg.id)); }
      const [saved] = await Promise.all([admin.from('conversations').update(patch).eq('id', c.id).select('id'), admin.from('twin_drafts').delete().eq('conv_id', c.id)]);
      must(saved);
    }
    return msg;
  });
}

export async function readChat(convId: string) {
  return asMe(async (me) => {
    const [{ c }, { data: p }] = await Promise.all([open(me.id, convId), admin.from('profile_private').select('privacy').eq('user_id', me.id).single()]);
    must(await admin.from('conv_reads').upsert({ conv_id: c.id, user_id: me.id, last_read_at: new Date().toISOString(), visible: p?.privacy?.receipts !== false }).select('conv_id'));
    await Promise.all([
      admin.from('conv_prefs').update({ force_unread: false }).eq('conv_id', c.id).eq('user_id', me.id).eq('force_unread', true),
      admin.from('notifications').update({ read: true }).eq('user_id', me.id).eq('href', `/chat/${c.id}`).eq('read', false),
    ]);
    return {};
  });
}
export async function chatPref(convId: string, key: 'muted' | 'force_unread', on: boolean) {
  return asMe(async (me) => {
    const { c } = await open(me.id, convId);
    must(await admin.from('conv_prefs').upsert({ conv_id: c.id, user_id: me.id, [oneOf(key, ['muted', 'force_unread'] as const, 'setting')]: !!on }).select('conv_id'));
    return {};
  });
}
/* Voice notes and shared documents are private files, opened with links that stop working after five minutes. */
export async function openFile(messageId: string) {
  return asMe(async (me) => {
    const { data: m } = await admin.from('messages').select('conv_id,kind,data').eq('id', uuid(messageId)).maybeSingle();
    if (!m) throw new Say('That message was not found.');
    await open(me.id, m.conv_id);
    if (m.kind === 'voice') return { url: must(await admin.storage.from('voice').createSignedUrl(m.data.path, 300)).signedUrl };
    if (m.kind !== 'doc') throw new Say('There is nothing to open.');
    const { data: d } = await admin.from('docs').select('name,path,rows').eq('id', m.data.doc).maybeSingle();
    if (!d) throw new Say('The owner removed this document.');
    if (!d.path) return { name: d.name as string, rows: d.rows as string[][] };
    return { url: must(await admin.storage.from('vault').createSignedUrl(d.path, 300)).signedUrl };
  });
}
export async function voiceUpload() {
  return asMe(async (me) => {
    await limit(`voice:${me.id}`, 20, 600);
    const path = `${me.id}/${crypto.randomUUID()}.webm`;
    return { path, token: must(await admin.storage.from('voice').createSignedUploadUrl(path)).token };
  });
}

/* ---------- Business side of a chat ---------- */
async function ownerChat(me: string, id: unknown) {
  const r = await open(me, id);
  if (!r.owner) throw new Say('Only the shop owner can do that.');
  return r.c;
}
export async function takeOver(convId: string, paused: boolean) {
  return asMe(async (me) => {
    const c = await ownerChat(me.id, convId);
    must(await admin.from('conversations').update({ twin_paused: !!paused, twin_for: null }).eq('id', c.id).select('id'));
    if (paused) await admin.from('twin_drafts').delete().eq('conv_id', c.id);
    return {};
  });
}
export async function answerDraft(convId: string, send: boolean) {
  return asMe(async (me) => {
    const c = await ownerChat(me.id, convId);
    const { data: d } = await admin.from('twin_drafts').delete().eq('conv_id', c.id).select('*').maybeSingle();
    if (!d) throw new Say('That draft is no longer waiting.');
    if (send) await deliver(c.id, d.plan as Plan, d.ask);
    return {};
  });
}
/* The owner offers an order by hand. The customer accepts or declines it. */
export async function offerOrder(convId: string, productId: string, qty: unknown, unit: unknown) {
  return asMe(async (me) => {
    const c = await ownerChat(me.id, convId);
    if (await blockedBetween(me.id, c.customer_id)) throw new Say('You cannot send orders in this chat.');
    const { data: o, error } = await admin.rpc('create_order', { c: c.id, pid: uuid(productId), n: whole(qty, 'Quantity', 1, 9999), price: whole(unit, 'Price', 1, 9999999), st: 'offered' });
    if (error) throw orderError(error.message);
    must(await admin.from('messages').insert({ conv_id: c.id, sender_id: me.id, from_shop: true, kind: 'order', data: { oid: o.id } }).select('id'));
    must(await admin.from('conversations').update({ twin_for: null, neg: null }).eq('id', c.id).select('id'));
    await notify('orders', [{ user_id: c.customer_id, icon: 'package', text: `${c.businesses!.name} sent you order ${o.code} to accept`, href: `/chat/${c.id}` }]);
    return {};
  });
}
const orderError = (m: string) => {
  const say = Object.entries({ below_floor: 'That is below your lowest price for this product.', above_list: 'That is above the listed price.', no_stock: 'There is not enough stock for that.', product_missing: 'That product is no longer for sale.', already_settled: 'This order has already been answered.' }).find(([k]) => m.includes(k));
  return say ? new Say(say[1]) : new Error(m);
};
/* The shop answers orders that wait for it, the customer answers orders the shop offered. */
export async function settleOrder(orderId: string, yes: boolean, reasonIn?: string) {
  return asMe(async (me) => {
    const { data: o } = await admin.from('orders').select('*, businesses!inner(owner_id,name)').eq('id', uuid(orderId)).maybeSingle();
    const biz = o?.businesses as { owner_id: string; name: string } | undefined, owner = biz?.owner_id === me.id;
    if (!o || !biz || !(owner || o.customer_id === me.id)) throw new Say('That order was not found.');
    if (o.status !== (owner ? 'awaiting' : 'offered')) throw new Say(['awaiting', 'offered'].includes(o.status) ? 'The other side has to answer this order.' : 'This order has already been answered.');
    const reason = yes ? null : String(reasonIn ?? '').trim().slice(0, 120) || null;
    const { error } = await admin.rpc('settle_order', { oid: o.id, yes: !!yes, why: reason });
    if (error) throw orderError(error.message);
    const total = npr(o.qty * o.unit);
    if (o.conv_id) {
      const words = owner
        ? yes ? `Your order ${o.code} is confirmed: ${o.qty} × ${o.product_name} for ${total}. We will message you when it is ready.` : `Sorry, we cannot accept order ${o.code} as it stands.${reason ? ` Reason: ${reason.toLowerCase()}.` : ''} Shall we work out another option?`
        : yes ? `I accept order ${o.code}: ${o.qty} × ${o.product_name} for ${total}.` : `No thanks, I will not take order ${o.code}.`;
      must(await admin.from('messages').insert({ conv_id: o.conv_id, sender_id: me.id, from_shop: owner, text: words }).select('id'));
      await admin.from('conversations').update({ neg: null, twin_for: null }).eq('id', o.conv_id);
    }
    if (yes) {
      const rows = [['Item', 'Qty', 'Rate', 'Amount'], [o.product_name, String(o.qty), o.unit.toLocaleString('en-IN'), (o.qty * o.unit).toLocaleString('en-IN')], ['Total (NPR)', '', '', (o.qty * o.unit).toLocaleString('en-IN')]];
      const base = { name: `Order ${o.code}, ${biz.name}`, folder: 'Receipts', rows, saved: true };
      must(await admin.from('docs').insert([{ ...base, owner_id: biz.owner_id, business_id: o.business_id }, ...(o.customer_id ? [{ ...base, owner_id: o.customer_id, business_id: null }] : [])]).select('id'));
    }
    const to = owner ? o.customer_id : biz.owner_id;
    if (to) await notify('orders', [{ user_id: to, business_id: owner ? null : o.business_id, icon: yes ? 'circle-check' : 'circle-x', text: owner ? `${biz.name} ${yes ? 'confirmed' : 'declined'} your order ${o.code}` : `${o.customer_name} ${yes ? 'accepted' : 'declined'} order ${o.code}`, href: '/orders' }]);
    return {};
  });
}
