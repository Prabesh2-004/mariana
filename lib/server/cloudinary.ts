import 'server-only';
import { createHash } from 'node:crypto';

const env = () => ({ cloud: process.env.CLOUDINARY_CLOUD_NAME, key: process.env.CLOUDINARY_API_KEY, secret: process.env.CLOUDINARY_API_SECRET });
export const photosReady = () => { const e = env(); return !!(e.cloud && e.key && e.secret); };

/* The browser uploads straight to Cloudinary with a short-lived signature. The secret stays here. */
export function signUpload(userId: string) {
  const e = env(), p = { allowed_formats: 'jpg,jpeg,png,webp,heic,avif', folder: `mariana/${userId}`, format: 'webp', timestamp: Math.floor(Date.now() / 1000), transformation: 'c_limit,w_1600,h_1600,q_auto' };
  const signature = createHash('sha1').update(Object.entries(p).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => `${k}=${v}`).join('&') + e.secret).digest('hex');
  return { url: `https://api.cloudinary.com/v1_1/${e.cloud}/image/upload`, fields: { ...p, timestamp: String(p.timestamp), api_key: e.key!, signature } as Record<string, string> };
}
/* Called when an account is deleted. */
export async function deletePhotos(userId: string) {
  if (!photosReady()) return;
  const e = env();
  const res = await fetch(`https://api.cloudinary.com/v1_1/${e.cloud}/resources/image/upload?prefix=${encodeURIComponent(`mariana/${userId}/`)}`, { method: 'DELETE', headers: { authorization: 'Basic ' + Buffer.from(`${e.key}:${e.secret}`).toString('base64') } });
  if (!res.ok) throw new Error(`Cloudinary delete failed: ${res.status}`);
}
