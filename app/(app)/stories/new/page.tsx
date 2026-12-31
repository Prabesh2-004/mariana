'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useApp } from '@/components/app';
import { StoryPic } from '@/components/pulse';
import { Avatar, Btn, Icon, Page, useOverlay } from '@/components/ui';
import { SCENE_NAMES } from '@/lib/art';
import { refresh, useProducts } from '@/lib/data';
import { uploadPhoto } from '@/lib/upload';
import { addStory } from '@/app/actions/social';
export default function New() {
  const { biz, face } = useApp(), { toast } = useOverlay(), r = useRouter(), products = useProducts(biz?.id).data ?? [], [text, setText] = useState(''), [image, setImage] = useState(''), [pick, setPick] = useState(''), [busy, setBusy] = useState(''), [err, setErr] = useState('');
  const choice = pick || (biz ? 'shop' : 'tea'), product = products.find((p) => p.id === choice) ?? null, art = image ? null : product ? 'product' : choice;
  const upload = async (f?: File) => { if (!f) return; setBusy('photo'); setErr(''); try { setImage(await uploadPhoto(f)); } catch (e) { setErr((e as Error).message); } setBusy(''); };
  const share = async () => { if (!text.trim()) return setErr('Write a short caption.'); setBusy('save'); const x = await addStory({ text, image: image || null, art, bizId: biz?.id, pid: product?.id }).catch(() => ({ ok: false as const, error: 'We could not reach the server.' })); setBusy(''); if (!x.ok) return setErr(x.error); await refresh('stories'); toast('Shared to Stories for 24 hours'); r.replace('/stories'); };
  const thumb = (key: string, label: string, s: Parameters<typeof StoryPic>[0]['s']) => <button key={key} type="button" aria-label={label} aria-pressed={choice === key} onClick={() => setPick(key)}><StoryPic s={s} /></button>;
  return <Page back="/stories" title={biz ? 'Post to Stories' : 'Add to Stories'} sub={biz ? 'Everyone on MARIANA can see it for 24 hours.' : 'People you have a chat with can see it for 24 hours.'}><div className="cols"><form onSubmit={(e) => { e.preventDefault(); void share(); }}>
    <div className="upl btn ghost"><Icon n="camera" s={18} /><span>{busy === 'photo' ? 'Uploading…' : image ? 'Change photo' : 'Use your own photo'}</span><input type="file" accept="image/*" aria-label="Choose a photo" onChange={(e) => void upload(e.target.files?.[0])} /></div>
    <fieldset className="artpick"><legend>{image ? 'Tag a product (optional)' : 'Or choose a picture'}</legend><div>{biz ? <>{thumb('shop', image ? 'No product' : 'Shop front', { image_url: null, art: 'shop', products: null, businesses: biz })}{products.map((p) => thumb(p.id, p.name, { image_url: null, art: 'product', products: p, businesses: null }))}</> : !image && SCENE_NAMES.map((a: string) => thumb(a, a, { image_url: null, art: a, products: null, businesses: null }))}</div></fieldset>
    <div className="field"><label htmlFor="cap">Caption</label><textarea id="cap" rows={3} maxLength={90} value={text} onChange={(e) => setText(e.target.value)} placeholder="Say something short" /><small>{90 - text.length} characters left</small></div>
    {product && <p className="note"><Icon n="tag" s={18} /> {product.name} will be tagged, so customers can open it or ask about it.</p>}{err && <p className="err" role="alert">{err}</p>}<Btn submit busy={!!busy} i="circle-play">Share to Stories</Btn></form>
    <div className="frame still"><StoryPic s={{ image_url: image || null, art, products: product, businesses: biz }} /><header><Avatar name={face.name} url={face.pic} color={face.color} c="sm" /><span className="grow"><b>{face.name}</b><small>Just now</small></span></header><div className="scontent"><p>{text || 'Your caption appears here'}</p></div></div></div></Page>;
}
