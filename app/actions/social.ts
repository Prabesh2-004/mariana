'use server';
import { admin, userDb } from '@/lib/server/db';
import { Say, asMe, blockedBetween, limit, must, myBusiness, notify, oneOf, photo, text, uuid } from '@/lib/server/act';

/* ---------- Finding people ---------- */
export async function findPeople(q: string) {
  return asMe(async (me) => {
    const s = String(q ?? '').trim().replace(/^@/, '').replace(/[%_,()*\\"]/g, '').slice(0, 40);
    if (s.length < 2) return [];
    await limit(`find:${me.id}`, 60, 60);
    // Asked as the person, so hidden and blocked profiles never come back.
    const r = await (await userDb()).from('profiles').select('id,name,handle,avatar_url,city').eq('discover', true).neq('id', me.id).or(`name.ilike.%${s}%,handle.ilike.${s}%`).limit(20);
    return must(r);
  });
}
export async function follow(businessId: string, on: boolean) {
  return asMe(async (me) => {
    const id = uuid(businessId), { data: b } = await admin.from('businesses').select('owner_id').eq('id', id).maybeSingle();
    if (!b) throw new Say('That shop was not found.');
    if (b.owner_id === me.id) throw new Say('This is your own shop.');
    must(on ? await admin.from('follows').upsert({ user_id: me.id, business_id: id }).select('user_id') : await admin.from('follows').delete().eq('user_id', me.id).eq('business_id', id).select('user_id'));
    return {};
  });
}

/* ---------- Stories ---------- */
export async function addStory(d: { text: string; image?: string | null; art?: string | null; bizId?: string | null; pid?: string | null }) {
  return asMe(async (me) => {
    const b = d.bizId ? await myBusiness(me.id, d.bizId) : null;
    await limit(`story:${me.id}`, 20, 86400, 'That is enough stories for one day. Try again tomorrow.');
    const image_url = photo(d.image), art = image_url || !d.art ? null : oneOf(d.art, ['tea', 'mountain', 'momo', 'rooftops', 'shop', 'product'] as const, 'picture');
    let product_id: string | null = null;
    if (d.pid && b) { const { data: p } = await admin.from('products').select('id').eq('id', uuid(d.pid)).eq('business_id', b.id).eq('archived', false).maybeSingle(); if (!p) throw new Say('That product was not found.'); product_id = p.id; }
    if (!image_url && !art) throw new Say('Choose a picture first.');
    must(await admin.from('stories').insert({ author_id: me.id, business_id: b?.id ?? null, product_id, image_url, art, text: text(d.text, 'Caption', 1, 90) }).select('id'));
    return {};
  });
}
export async function removeStory(id: string) { return asMe(async (me) => { must(await admin.from('stories').delete().eq('id', uuid(id)).eq('author_id', me.id).select('id')); return {}; }); }
export async function sawStory(id: string) { return asMe(async (me) => { await admin.from('story_views').upsert({ story_id: uuid(id), user_id: me.id }); return {}; }); }

/* ---------- Hubs ---------- */
export async function createHub(d: { name: string; topic: string; description: string; image?: string | null }) {
  return asMe(async (me) => {
    const row = { name: text(d.name, 'Hub name', 3, 40), topic: text(d.topic, 'Topic', 2, 30), description: text(d.description, 'Description', 0, 200), image_url: photo(d.image), art: 'rooftops', created_by: me.id };
    await limit(`hub:${me.id}`, 3, 86400, 'You can start 3 Hubs a day.');
    const h = must(await admin.from('hubs').insert(row).select('id').single());
    must(await admin.from('hub_members').insert({ hub_id: h.id, user_id: me.id, role: 'organiser' }).select('hub_id'));
    return h.id as string;
  });
}
export async function joinHub(id: string, on: boolean) {
  return asMe(async (me) => { must(on ? await admin.from('hub_members').upsert({ hub_id: uuid(id), user_id: me.id }, { ignoreDuplicates: true }).select('hub_id') : await admin.from('hub_members').delete().eq('hub_id', uuid(id)).eq('user_id', me.id).select('hub_id')); return {}; });
}
/* Only the person who created a Hub can delete it. Its members, discussions and posts go with it. */
export async function deleteHub(id: string) {
  return asMe(async (me) => {
    const gone = must(await admin.from('hubs').delete().eq('id', uuid(id)).eq('created_by', me.id).select('id'));
    if (!gone.length) throw new Say('Only the person who created this Hub can delete it.');
    return {};
  });
}
async function memberOf(me: string, hub: string) {
  const { data } = await admin.from('hub_members').select('hub_id').eq('hub_id', hub).eq('user_id', me).maybeSingle();
  if (!data) throw new Say('Join this Hub to take part.');
}
async function post(me: { id: string; name: string }, thread: string, body: string, bizId?: string | null) {
  const b = bizId ? await myBusiness(me.id, bizId) : null;
  must(await admin.from('posts').insert({ thread_id: thread, author_id: me.id, business_id: b?.id ?? null, author_name: b?.name ?? me.name, text: text(body, 'Your post', 1, 1000) }).select('id'));
}
export async function startThread(hubId: string, title: string, body: string, bizId?: string | null) {
  return asMe(async (me) => {
    const hub = uuid(hubId), t = text(title, 'Title', 3, 80); text(body, 'Your post', 1, 1000);
    await memberOf(me.id, hub); await limit(`thread:${me.id}`, 10, 3600);
    const th = must(await admin.from('threads').insert({ hub_id: hub, title: t, author_id: me.id }).select('id').single());
    await post(me, th.id, body, bizId);
    const { data: h } = await admin.from('hubs').select('name').eq('id', hub).single();
    const others = must(await admin.from('hub_members').select('user_id').eq('hub_id', hub).neq('user_id', me.id).limit(5000));
    await notify('hubs', others.map((o) => ({ user_id: o.user_id, icon: 'users', text: `${me.name} started “${t}” in ${h?.name}`, href: `/thread/${th.id}` })));
    return th.id as string;
  });
}
export async function reply(threadId: string, body: string, bizId?: string | null) {
  return asMe(async (me) => {
    const { data: t } = await admin.from('threads').select('id,hub_id').eq('id', uuid(threadId)).maybeSingle();
    if (!t) throw new Say('That discussion was not found.');
    await memberOf(me.id, t.hub_id); await limit(`post:${me.id}`, 20, 60);
    await post(me, t.id, body, bizId);
    await admin.from('threads').update({ last_at: new Date().toISOString() }).eq('id', t.id);
    return {};
  });
}
export async function removePost(id: string) { return asMe(async (me) => { must(await admin.from('posts').delete().eq('id', uuid(id)).eq('author_id', me.id).select('id')); return {}; }); }

/* ---------- Safety ---------- */
export async function block(userId: string, on: boolean) {
  return asMe(async (me) => {
    const id = uuid(userId);
    if (id === me.id) throw new Say('You cannot block yourself.');
    must(on ? await admin.from('blocks').upsert({ blocker_id: me.id, blocked_id: id }).select('blocker_id') : await admin.from('blocks').delete().eq('blocker_id', me.id).eq('blocked_id', id).select('blocker_id'));
    return {};
  });
}
/* A blocked shop is blocked through its owner. */
export async function blockShop(businessId: string) {
  const r = await asMe(async () => { const { data: b } = await admin.from('businesses').select('owner_id').eq('id', uuid(businessId)).maybeSingle(); if (!b) throw new Say('That shop was not found.'); return b.owner_id as string; });
  return r.ok ? block(r.data, true) : r;
}
export async function blockedPeople() {
  return asMe(async (me) => {
    const ids = must(await admin.from('blocks').select('blocked_id').eq('blocker_id', me.id)).map((b) => b.blocked_id);
    return ids.length ? must(await admin.from('profiles').select('id,name,handle,avatar_url').in('id', ids)) : [];
  });
}
export async function report(type: string, id: string, reason: string, note: string) {
  return asMe(async (me) => {
    await limit(`report:${me.id}`, 10, 3600);
    must(await admin.from('reports').insert({ reporter_id: me.id, target_type: oneOf(type, ['user', 'business', 'message', 'story', 'hub', 'post'] as const, 'item'), target_id: uuid(id), reason: text(reason, 'Reason', 2, 60), note: text(note, 'Note', 0, 500) }).select('id'));
    return {};
  });
}
export async function canMessage(userId: string) { return asMe(async (me) => !(await blockedBetween(me.id, uuid(userId)))); }
