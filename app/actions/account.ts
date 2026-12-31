'use server';
import { admin, userDb } from '@/lib/server/db';
import { HANDLE, Say, asMe, limit, must, myBusiness, oneOf, photo, text, uuid } from '@/lib/server/act';
import { deletePhotos } from '@/lib/server/cloudinary';

export async function saveProfile(d: { name: string; handle: string; bio: string; city: string; phone: string; avatar_url?: string | null }) {
  return asMe(async (me) => {
    const handle = String(d.handle).trim().toLowerCase();
    if (!HANDLE.test(handle)) throw new Say('Handles use 3 to 20 lowercase letters, numbers or dots.');
    const phone = text(d.phone, 'Phone', 0, 20);
    if (phone && !/^[+\d][\d\s-]{6,}$/.test(phone)) throw new Say('Enter a valid phone number, or leave it empty.');
    const old = must(await admin.from('profiles').select('avatar_url').eq('id', me.id).single()), priv = must(await admin.from('profile_private').select('privacy').eq('user_id', me.id).single());
    const { error } = await admin.from('profiles').update({ name: text(d.name, 'Your name', 2, 40), handle, bio: text(d.bio, 'About', 0, 140), city: text(d.city, 'City', 0, 60), avatar_url: d.avatar_url === old.avatar_url ? old.avatar_url : photo(d.avatar_url), phone_public: priv.privacy.phone && phone ? phone : null }).eq('id', me.id);
    if (error?.code === '23505') throw new Say('That handle is taken. Try another one.');
    if (error) throw new Error(error.message);
    must(await admin.from('profile_private').update({ phone }).eq('user_id', me.id).select('user_id'));
    return {};
  });
}
export async function saveSetting(group: 'privacy' | 'notif' | 'lang' | 'theme', key: string, value: boolean | string) {
  return asMe(async (me) => {
    const p = must(await admin.from('profile_private').select('*').eq('user_id', me.id).single());
    if (group === 'lang' || group === 'theme') {
      must(await admin.from('profile_private').update({ [group]: group === 'lang' ? oneOf(value as string, ['en', 'ne'] as const, 'language') : oneOf(value as string, ['light', 'dark'] as const, 'look') }).eq('user_id', me.id).select('user_id'));
      return {};
    }
    const g = oneOf(group, ['privacy', 'notif'] as const, 'setting');
    if (!(key in p[g])) throw new Say('That setting was not found.');
    must(await admin.from('profile_private').update({ [g]: { ...p[g], [key]: !!value } }).eq('user_id', me.id).select('user_id'));
    if (g === 'privacy') {
      const patch = key === 'discover' ? { discover: !!value } : key === 'phone' ? { phone_public: value && p.phone ? p.phone : null } : key === 'lastSeen' ? { last_seen_at: value ? new Date().toISOString() : null } : null;
      if (patch) must(await admin.from('profiles').update(patch).eq('id', me.id).select('id'));
      if (key === 'receipts') await admin.from('conv_reads').update({ visible: !!value }).eq('user_id', me.id);
    }
    return {};
  });
}
export async function heartbeat() {
  return asMe(async (me) => {
    const { data: p } = await admin.from('profile_private').select('privacy').eq('user_id', me.id).single();
    if (p?.privacy?.lastSeen !== false) await admin.from('profiles').update({ last_seen_at: new Date().toISOString() }).eq('id', me.id);
    return {};
  });
}
export async function readNotes(id?: string) {
  return asMe(async (me) => {
    let q = admin.from('notifications').update({ read: true }).eq('user_id', me.id).eq('read', false).lte('visible_at', new Date().toISOString());
    if (id) q = q.eq('id', uuid(id));
    must(await q.select('id')); return {};
  });
}
export async function askSupport(message: string) {
  return asMe(async (me) => { const t = text(message, 'Your question', 5, 1000); await limit(`help:${me.id}`, 5, 3600); must(await admin.from('support_messages').insert({ user_id: me.id, text: t }).select('id')); return {}; });
}

/* ---------- Vault ---------- */
const TYPES: Record<string, string> = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'text/plain': 'txt', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx' };
export async function docTicket(mime: string) {
  return asMe(async (me) => {
    if (!TYPES[mime]) throw new Say('You can save PDF, Word, Excel, text and photo files.');
    await limit(`doc:${me.id}`, 30, 3600);
    const { count } = await admin.from('docs').select('*', { count: 'exact', head: true }).eq('owner_id', me.id).not('path', 'is', null);
    if ((count ?? 0) >= 100) throw new Say('Your Vault is full. Delete a file first.');
    const path = `${me.id}/${crypto.randomUUID()}.${TYPES[mime]}`;
    return { path, token: must(await admin.storage.from('vault').createSignedUploadUrl(path)).token };
  });
}
export async function saveDoc(d: { path: string; name: string; folder: string; bizId?: string | null }) {
  return asMe(async (me) => {
    if (typeof d.path !== 'string' || !d.path.startsWith(`${me.id}/`) || d.path.includes('..')) throw new Say('That file could not be saved.');
    const b = d.bizId ? await myBusiness(me.id, d.bizId) : null;
    const { data: info } = await admin.storage.from('vault').info(d.path);
    if (!info) throw new Say('The upload did not finish. Please try again.');
    must(await admin.from('docs').insert({ owner_id: me.id, business_id: b?.id ?? null, name: text(d.name, 'Name', 1, 80), folder: text(d.folder, 'Folder', 1, 30), path: d.path, mime: info.contentType ?? '', size: info.size ?? 0 }).select('id'));
    return {};
  });
}
export async function docLink(id: string) {
  return asMe(async (me) => {
    const { data: d } = await admin.from('docs').select('path').eq('id', uuid(id)).eq('owner_id', me.id).maybeSingle();
    if (!d?.path) throw new Say('That file was not found.');
    return must(await admin.storage.from('vault').createSignedUrl(d.path, 300)).signedUrl;
  });
}
export async function starDoc(id: string, on: boolean) { return asMe(async (me) => { must(await admin.from('docs').update({ saved: !!on }).eq('id', uuid(id)).eq('owner_id', me.id).select('id')); return {}; }); }
export async function removeDoc(id: string) {
  return asMe(async (me) => {
    const { data: d } = await admin.from('docs').delete().eq('id', uuid(id)).eq('owner_id', me.id).select('path').maybeSingle();
    if (d?.path) await admin.storage.from('vault').remove([d.path]);
    return {};
  });
}

/* Removes the person, their businesses, chats, files and photos. It cannot be undone. */
export async function deleteAccount(handle: string) {
  return asMe(async (me) => {
    const { data: p } = await admin.from('profiles').select('handle').eq('id', me.id).single();
    if (String(handle).trim().replace(/^@/, '').toLowerCase() !== p?.handle) throw new Say('Type your own handle to confirm.');
    for (const bucket of ['vault', 'voice']) {
      for (;;) {
        const files = must(await admin.storage.from(bucket).list(me.id, { limit: 100 }));
        if (!files.length) break;
        must(await admin.storage.from(bucket).remove(files.map((f) => `${me.id}/${f.name}`)));
      }
    }
    await deletePhotos(me.id);
    const { error } = await admin.auth.admin.deleteUser(me.id);
    if (error) throw new Error(error.message);
    await (await userDb()).auth.signOut({ scope: 'local' }).catch(() => {});
    return {};
  });
}
