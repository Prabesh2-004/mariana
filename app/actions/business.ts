'use server';
import { admin } from '@/lib/server/db';
import { HANDLE, Say, asMe, limit, must, myBusiness, notify, oneOf, photo, text, uuid, whole } from '@/lib/server/act';
import { photosReady, signUpload } from '@/lib/server/cloudinary';

const COLORS = ['#0a5560', '#8a2f4f', '#2e6b4f', '#6a4a9c', '#a34a1f', '#2c5f8a'] as const;
export async function photoTicket() {
  return asMe(async (me) => {
    if (!photosReady()) throw new Say('Photo uploads are not set up on this site yet.');
    await limit(`photo:${me.id}`, 60, 3600);
    return signUpload(me.id);
  });
}
export async function createBusiness(d: { name: string; category: string; address: string; color: string }) {
  return asMe(async (me) => {
    const name = text(d.name, 'Business name', 2, 30), address = text(d.address, 'The address', 4, 60), color = oneOf(d.color, COLORS, 'colour');
    const { data: mine } = await admin.from('businesses').select('name').eq('owner_id', me.id);
    if ((mine?.length ?? 0) >= 10) throw new Say('One account can run up to 10 businesses.');
    if (mine?.some((b) => b.name.toLowerCase() === name.toLowerCase())) throw new Say('You already have a business with that name.');
    await limit(`biz:${me.id}`, 5, 3600);
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '.').replace(/^\.+|\.+$/g, '').slice(0, 14);
    const code = (name.toUpperCase().replace(/[^A-Z]/g, '') + 'MB').slice(0, 2);
    for (let i = 0; i < 6; i++) {
      const handle = i === 0 && slug.length >= 3 ? slug : `${slug || 'shop'}.${Math.random().toString(36).slice(2, 6)}`;
      const r = await admin.from('businesses').insert({ owner_id: me.id, name, handle, category: text(d.category, 'Category', 2, 30), color, code }).select('id').single();
      if (r.error?.code === '23505') continue;
      const id = must(r).id as string;
      must(await admin.from('shops').insert({ business_id: id, name: 'Main shop', address }).select('id'));
      must(await admin.from('twin_settings').insert({ business_id: id, negotiate: true }).select('business_id'));
      return id;
    }
    throw new Say('Please try a slightly different name.');
  });
}
export async function saveBusiness(id: string, d: { name: string; category: string; bio: string; email: string; hours: string; handle: string; logo_url?: string | null; cover_url?: string | null }) {
  return asMe(async (me) => {
    const b = await myBusiness(me.id, id), handle = String(d.handle).trim().toLowerCase();
    if (!HANDLE.test(handle)) throw new Say('Handles use 3 to 20 lowercase letters, numbers or dots.');
    const { error } = await admin.from('businesses').update({
      name: text(d.name, 'Business name', 2, 30), handle, category: text(d.category, 'Category', 2, 30), bio: text(d.bio, 'Description', 0, 160), email: text(d.email, 'Email', 0, 120), hours: text(d.hours, 'Opening hours', 0, 160),
      logo_url: d.logo_url === b.logo_url ? b.logo_url : photo(d.logo_url), cover_url: d.cover_url === b.cover_url ? b.cover_url : photo(d.cover_url),
    }).eq('id', b.id);
    if (error?.code === '23505') throw new Say('That handle is taken. Try another one.');
    if (error) throw new Error(error.message);
    return {};
  });
}
export async function saveShop(bizId: string, shopId: string | null, d: { name: string; address: string; phone: string }) {
  return asMe(async (me) => {
    const b = await myBusiness(me.id, bizId);
    const row = { name: text(d.name, 'Shop name', 2, 30), address: text(d.address, 'The address', 4, 60), phone: text(d.phone, 'Phone', 0, 20) };
    if (!shopId) { const { count } = await admin.from('shops').select('*', { count: 'exact', head: true }).eq('business_id', b.id); if ((count ?? 0) >= 20) throw new Say('A business can have up to 20 shops.'); }
    const r = shopId ? await admin.from('shops').update(row).eq('id', uuid(shopId)).eq('business_id', b.id).select('id') : await admin.from('shops').insert({ ...row, business_id: b.id }).select('id');
    if (r.error?.code === '23505') throw new Say('Another of your shops already has that name.');
    if (!must(r).length) throw new Say('That shop was not found.');
    return must(r)[0].id as string;
  });
}

type ProductIn = { name: string; category: string; price: unknown; floor: unknown; stock: unknown; description: string; details: string; sizes: string; colors: { n: string; hex: string }[]; images: string[]; not_at: string[] };
const lines = (s: unknown, by: RegExp, max: number, len: number) => [...new Set(String(s ?? '').split(by).map((x) => x.trim().slice(0, len)).filter(Boolean))].slice(0, max);
export async function saveProduct(bizId: string, productId: string | null, d: ProductIn) {
  return asMe(async (me) => {
    const b = await myBusiness(me.id, bizId);
    const price = whole(d.price, 'Price', 1, 9999999), floor = whole(d.floor, 'Lowest price', 1, 9999999);
    if (floor > price) throw new Say('The lowest price cannot be higher than the listed price.');
    const old = productId ? must(await admin.from('products').select('id,images').eq('id', uuid(productId)).eq('business_id', b.id).maybeSingle()) as { id: string; images: string[] } | null : null;
    if (productId && !old) throw new Say('That product was not found.');
    if (!old) { const { count } = await admin.from('products').select('*', { count: 'exact', head: true }).eq('business_id', b.id).eq('archived', false); if ((count ?? 0) >= 120) throw new Say('A business can list up to 120 products.'); }
    const { data: shops } = await admin.from('shops').select('id').eq('business_id', b.id);
    const row = {
      name: text(d.name, 'Product name', 2, 60), category: text(d.category, 'Category', 1, 30), price, stock: whole(d.stock, 'Stock', 0, 999999), description: text(d.description, 'Description', 0, 600),
      details: lines(d.details, /\n/, 8, 80), sizes: lines(d.sizes, /,/, 12, 20),
      colors: (Array.isArray(d.colors) ? d.colors : []).slice(0, 10).filter((c) => c?.n?.trim() && /^#[0-9a-f]{6}$/i.test(c.hex)).map((c) => ({ n: c.n.trim().slice(0, 20), hex: c.hex.toLowerCase() })),
      images: (Array.isArray(d.images) ? d.images : []).slice(0, 6).map((u) => (old?.images.includes(u) ? u : photo(u)!)).filter(Boolean),
      not_at: (shops ?? []).map((s) => s.id).filter((s) => d.not_at?.includes(s)),
    };
    const id = old ? must(await admin.from('products').update(row).eq('id', old.id).select('id').single()).id : must(await admin.from('products').insert({ ...row, business_id: b.id }).select('id').single()).id;
    must(await admin.from('product_rules').upsert({ product_id: id, floor }).select('product_id'));
    await closeOffers(b.id, id);
    return id as string;
  });
}
export async function removeProduct(bizId: string, productId: string) {
  return asMe(async (me) => {
    const b = await myBusiness(me.id, bizId);
    must(await admin.from('products').update({ archived: true, stock: 0 }).eq('id', uuid(productId)).eq('business_id', b.id).select('id'));
    await closeOffers(b.id, productId);
    return {};
  });
}
/* A rule change closes open offers, so an old price can never be accepted. */
async function closeOffers(bizId: string, pid?: string) {
  const { data: cs } = await admin.from('conversations').select('id,neg').eq('business_id', bizId).not('neg', 'is', null);
  const ids = (cs ?? []).filter((c) => !pid || c.neg?.pid === pid).map((c) => c.id);
  if (ids.length) { await admin.from('conversations').update({ neg: null }).in('id', ids); await admin.from('twin_drafts').delete().in('conv_id', ids); }
}

/* ---------- Mariana Twin ---------- */
export async function saveTwin(bizId: string, d: { on?: boolean; auto?: boolean; lang?: string; negotiate?: boolean }) {
  return asMe(async (me) => {
    const b = await myBusiness(me.id, bizId);
    if (d.on === true && !process.env.GEMINI_API_KEY) throw new Say('The AI key is not set up on this site yet.');
    if (d.on !== undefined || d.auto !== undefined) must(await admin.from('businesses').update({ ...(d.on !== undefined && { twin_on: !!d.on }), ...(d.auto !== undefined && { twin_auto: !!d.auto }) }).eq('id', b.id).select('id'));
    if (d.lang !== undefined || d.negotiate !== undefined) must(await admin.from('twin_settings').update({ ...(d.lang !== undefined && { lang: oneOf(d.lang, ['auto', 'en', 'ne'] as const, 'language') }), ...(d.negotiate !== undefined && { negotiate: !!d.negotiate }) }).eq('business_id', b.id).select('business_id'));
    if (d.negotiate !== undefined) await closeOffers(b.id);
    if (d.on === false || d.auto === true) {
      const { data: cs } = await admin.from('conversations').select('id').eq('business_id', b.id);
      if (cs?.length) await admin.from('twin_drafts').delete().in('conv_id', cs.map((c) => c.id));
    }
    return {};
  });
}
export async function saveRules(bizId: string, d: { pid?: string; floor?: unknown; bulk_qty: unknown; discount: unknown }) {
  return asMe(async (me) => {
    const b = await myBusiness(me.id, bizId), row = { bulk_qty: whole(d.bulk_qty, 'Bulk quantity', 2, 9999), discount: whole(d.discount, 'Discount', 0, 90) };
    if (d.pid) {
      const { data: p } = await admin.from('products').select('id,price').eq('id', uuid(d.pid)).eq('business_id', b.id).maybeSingle();
      if (!p) throw new Say('That product was not found.');
      must(await admin.from('product_rules').upsert({ product_id: p.id, floor: whole(d.floor, 'Lowest price', 1, p.price) }).select('product_id'));
    }
    must(await admin.from('twin_settings').update(row).eq('business_id', b.id).select('business_id'));
    await closeOffers(b.id);
    return {};
  });
}
export async function saveFaq(bizId: string, faqId: string | null, q: string, a: string) {
  return asMe(async (me) => {
    const b = await myBusiness(me.id, bizId), row = { q: text(q, 'The question', 3, 160), a: text(a, 'The answer', 2, 600) };
    if (!faqId) { const { count } = await admin.from('faqs').select('*', { count: 'exact', head: true }).eq('business_id', b.id); if ((count ?? 0) >= 60) throw new Say('You can save up to 60 answers.'); }
    must(faqId ? await admin.from('faqs').update(row).eq('id', uuid(faqId)).eq('business_id', b.id).select('id') : await admin.from('faqs').insert({ ...row, business_id: b.id }).select('id'));
    return {};
  });
}
export async function removeFaq(bizId: string, faqId: string) {
  return asMe(async (me) => { const b = await myBusiness(me.id, bizId); must(await admin.from('faqs').delete().eq('id', uuid(faqId)).eq('business_id', b.id).select('id')); return {}; });
}

/* ---------- Megaphone ---------- */
const audience = async (bizId: string, kind: string) => {
  if (kind === 'followers') return must(await admin.from('follows').select('user_id').eq('business_id', bizId).limit(20000)).map((f) => f.user_id as string);
  const n = new Map<string, number>();
  must(await admin.from('orders').select('customer_id').eq('business_id', bizId).eq('status', 'confirmed').not('customer_id', 'is', null).limit(20000)).forEach((o) => n.set(o.customer_id, (n.get(o.customer_id) ?? 0) + 1));
  return [...n].filter(([, k]) => k >= 2).map(([u]) => u);
};
export async function audienceSizes(bizId: string) {
  return asMe(async (me) => { const b = await myBusiness(me.id, bizId); return { followers: (await audience(b.id, 'followers')).length, repeat: (await audience(b.id, 'repeat')).length }; });
}
export async function announce(bizId: string, d: { title: string; body: string; audience: string; pid?: string; at?: string }) {
  return asMe(async (me) => {
    const b = await myBusiness(me.id, bizId), kind = oneOf(d.audience, ['followers', 'repeat'] as const, 'audience');
    const at = d.at ? new Date(d.at) : new Date();
    if (d.at && (isNaN(+at) || +at < Date.now() || +at > Date.now() + 90 * 864e5)) throw new Say('Choose a time in the next 90 days.');
    const row = { business_id: b.id, title: text(d.title, 'Title', 3, 60), body: text(d.body, 'Message', 10, 400), audience: kind, product_id: d.pid ? uuid(d.pid) : null, publish_at: at.toISOString() };
    if (row.product_id) { const { data: p } = await admin.from('products').select('id').eq('id', row.product_id).eq('business_id', b.id).maybeSingle(); if (!p) throw new Say('That product was not found.'); }
    await limit(`announce:${b.id}`, 5, 86400, 'You can send 5 announcements a day, so customers do not get tired of them.');
    const a = must(await admin.from('announcements').insert(row).select('id').single());
    await notify('megaphone', (await audience(b.id, kind)).map((u) => ({ user_id: u, announcement_id: a.id, icon: 'megaphone', text: `${b.name}: ${row.title}`, href: '/megaphone', visible_at: row.publish_at })));
    return {};
  });
}
export async function announcementNow(bizId: string, id: string) {
  return asMe(async (me) => {
    const b = await myBusiness(me.id, bizId), now = new Date().toISOString();
    const a = must(await admin.from('announcements').update({ publish_at: now }).eq('id', uuid(id)).eq('business_id', b.id).select('id'));
    if (a.length) await admin.from('notifications').update({ visible_at: now }).eq('announcement_id', a[0].id);
    return {};
  });
}
export async function removeAnnouncement(bizId: string, id: string) {
  return asMe(async (me) => { const b = await myBusiness(me.id, bizId); must(await admin.from('announcements').delete().eq('id', uuid(id)).eq('business_id', b.id).select('id')); return {}; });
}
