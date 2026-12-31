'use client';
import { photoTicket } from '@/app/actions/business';

/* Sends one photo straight to Cloudinary and returns its address. */
export async function uploadPhoto(file: File): Promise<string> {
  if (!file.type.startsWith('image/') && !/\.heic$/i.test(file.name)) throw new Error('Choose a photo file.');
  if (file.size > 10 * 1024 * 1024) throw new Error('That photo is too large. The limit is 10 MB.');
  const t = await photoTicket();
  if (!t.ok) throw new Error(t.error);
  const f = new FormData();
  Object.entries(t.data.fields).forEach(([k, v]) => f.append(k, v));
  f.append('file', file);
  const r = await fetch(t.data.url, { method: 'POST', body: f });
  if (!r.ok) throw new Error('The photo could not be uploaded. Please try again.');
  return (await r.json()).secure_url as string;
}
