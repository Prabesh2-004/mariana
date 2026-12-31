'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Accounts, CATS, NewBiz, Places, useApp } from './app';
import { ProductCard, SafetyRows, useMessageShop } from './cards';
import { Avatar, Btn, Chips, Empty, Field, Form, Icon, IconBtn, Page, Search, Select, Spin, Svg, Twin, sized, useOverlay } from './ui';
import { storefrontSvg } from '@/lib/art';
import { refresh, useFollowers, useFollows, useProducts } from '@/lib/data';
import { plural } from '@/lib/format';
import { uploadPhoto } from '@/lib/upload';
import type { Biz, Product } from '@/lib/types';
import { removeProduct, saveBusiness, saveProduct } from '@/app/actions/business';
import { follow } from '@/app/actions/social';

export function ShopView({ b }: { b: Biz }) {
  const { me } = useApp(), { open, toast } = useOverlay(), talk = useMessageShop(), own = b.owner_id === me.id, { data } = useProducts(b.id), follows = useFollows().data ?? [], fans = useFollowers(b.id).data ?? 0, on = follows.includes(b.id);
  const [at, setAt] = useState(b.shops[0]?.id), [q, setQ] = useState(''), [cat, setCat] = useState('All'), shop = b.shops.find((s) => s.id === at) ?? b.shops[0], s = q.trim().toLowerCase();
  const here = (data ?? []).filter((p) => !p.not_at.includes(shop?.id)), list = here.filter((p) => (cat === 'All' || p.category === cat) && (!s || (p.name + p.category + p.description).toLowerCase().includes(s)));
  return <Page c="widepage" back={own ? undefined : '/shop'}><section className="shop"><div className="cover">{b.cover_url ? <img className="art" src={sized(b.cover_url, 1200)} alt="" /> : <Svg html={storefrontSvg(b.name, b.color, data ?? [])} />}</div>
    <div className="shopid"><Avatar name={b.name} url={b.logo_url} color={b.color} c="xl" /><div className="grow"><h1>{b.name}</h1><p>{b.category} · @{b.handle} · {plural(fans, 'follower')}</p></div><div className="acts">{own ? <><Btn c="ghost" i="pencil" onClick={() => open('Edit business', <BizForm b={b} />)}>Edit</Btn><Btn i="plus" onClick={() => open('Add a product', <ProductForm b={b} />)}>Add product</Btn></>
      : <><Btn c="ghost" i={on ? 'check' : 'plus'} onClick={async () => { const r = await follow(b.id, !on); toast(r.ok ? (on ? `Unfollowed ${b.name}` : `Following ${b.name}`) : r.error, r.ok ? 'ok' : 'bad'); void refresh('follows', 'followers', 'anns'); }}>{on ? 'Following' : 'Follow'}</Btn><Btn i="message-circle" onClick={() => talk(b.id)}>Message</Btn><IconBtn i="ellipsis-vertical" label="More" onClick={() => open('More', <><h2>{b.name}</h2><div className="picklist"><SafetyRows biz={b.id} name={b.name} /></div></>)} /></>}</div></div>
    {b.bio ? <p className="about">{b.bio}</p> : <p className="about" />}
    <dl className="facts"><div><Icon n="map-pin" /><dt>{shop?.name}</dt><dd>{shop?.address}</dd></div>{(shop?.phone || b.email) && <div><Icon n="phone" /><dt>Contact</dt><dd>{shop?.phone}{shop?.phone && b.email && <br />}{b.email}</dd></div>}{b.hours && <div><Icon n="clock" /><dt>Hours</dt><dd style={{ whiteSpace: 'pre-line' }}>{b.hours}</dd></div>}<div><Twin s={22} on={b.twin_on} /><dt>Mariana Twin</dt><dd>{b.twin_on ? 'An AI assistant answers questions here, any time' : 'Off. The owner replies personally'}</dd></div></dl></section>
    {b.shops.length > 1 && <Chips items={b.shops.map((x) => x.name)} on={shop.name} set={(v) => { setAt(b.shops.find((x) => x.name === v)!.id); setCat('All'); }} />}
    {own && <Btn c="quiet" i="map-pin" onClick={() => open('Businesses and shops', <Places />)}>Manage shops</Btn>}
    <header className="prodhead"><div className="grow"><h2>Products</h2>{own && here.length > 0 && <p>Open one to change its price, stock or photos.</p>}</div></header>
    {here.length > 3 && <div className="filters"><Search value={q} set={setQ} label="Search products" /><Chips items={['All', ...new Set(here.map((p) => p.category))]} on={cat} set={setCat} /></div>}
    {!data ? <Spin /> : <div className="products">{list.map((p) => <ProductCard key={p.id} p={p} />)}{!list.length && (here.length ? <Empty i="shopping-bag" title="No products found" text="Try another word or category."><Btn c="ghost small" onClick={() => { setQ(''); setCat('All'); }}>Show all products</Btn></Empty> : <Empty i="shopping-bag" title="No products yet" text={own ? 'Add your first product so customers can ask about it.' : 'This shop has not added anything yet.'}>{own && <Btn c="small" i="plus" onClick={() => open('Add a product', <ProductForm b={b} />)}>Add product</Btn>}</Empty>)}</div>}</Page>;
}
/* Shown when a page needs a business but the person is using their personal account. */
export function NoBiz() {
  const { bizs } = useApp(), { open } = useOverlay();
  if (bizs.length) return <><h2>Choose a business</h2><div className="card list"><Accounts stay /></div></>;
  return <Empty i="store" title="No business yet" text="Create one to sell, take orders and use the Mariana Twin."><Btn onClick={() => open('Create a business', <NewBiz />)}>Create a business</Btn></Empty>;
}

/* One photo with a change button. */
export function PhotoPick({ label, url, set, name, color }: { label: string; url: string | null; set: (u: string | null) => void; name: string; color?: string }) {
  const [busy, setBusy] = useState(false), { toast } = useOverlay();
  return <div className="pickph"><Avatar name={name} url={url} color={color} c="xl" /><div className="acts"><div className="upl btn small ghost"><Icon n="camera" s={18} /><span>{busy ? 'Uploading…' : label}</span><input type="file" accept="image/*" aria-label={label} disabled={busy} onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; setBusy(true); try { set(await uploadPhoto(f)); } catch (x) { toast((x as Error).message, 'bad'); } setBusy(false); }} /></div>{url && <Btn c="small quiet" onClick={() => set(null)}>Remove</Btn>}</div></div>;
}
export function BizForm({ b }: { b: Biz }) {
  const { close, toast } = useOverlay(), [logo, setLogo] = useState(b.logo_url), [cover, setCover] = useState(b.cover_url);
  return <><h2>Edit business</h2><Form save="Save" cancel={close} onSave={async (d) => { const r = await saveBusiness(b.id, { name: d.name, handle: d.handle, category: d.category, bio: d.bio, email: d.email, hours: d.hours, logo_url: logo, cover_url: cover }); if (!r.ok) return r.error; await refresh('mybiz', 'biz', 'bizs'); close(); toast('Business saved'); }}>
    <PhotoPick label="Change logo" url={logo} set={setLogo} name={b.name} color={b.color} /><PhotoPick label="Change cover" url={cover} set={setCover} name="Cover" color={b.color} />
    <Field label="Business name" name="name" maxLength={30} defaultValue={b.name} /><Field label="Handle" name="handle" prefix="@" maxLength={20} autoCapitalize="none" defaultValue={b.handle} /><Select label="Category" name="category" defaultValue={b.category} options={[...new Set([b.category, ...CATS])].map((c) => [c, c])} />
    <Field label="Description" name="bio" area={3} maxLength={160} defaultValue={b.bio} /><Field label="Opening hours" name="hours" area={2} maxLength={160} defaultValue={b.hours} placeholder={'Sunday to Friday: 10:00 – 19:00\nSaturday: 11:00 – 17:00'} hint="Your Twin uses this too." /><Field label="Email (optional)" name="email" type="email" maxLength={120} defaultValue={b.email} /></Form></>;
}
export function ProductForm({ b, p }: { b: Biz; p?: Product }) {
  const { close, toast, open } = useOverlay(), r = useRouter(), [images, setImages] = useState(p?.images ?? []), [colors, setColors] = useState(p?.colors ?? []), [busy, setBusy] = useState(false), cats = [...new Set((useProducts(b.id).data ?? []).map((x) => x.category))];
  const add = async (fs: FileList | null) => { if (!fs?.length) return; setBusy(true); try { for (const f of [...fs].slice(0, 6 - images.length)) { const u = await uploadPhoto(f); setImages((x) => [...x, u]); } } catch (x) { toast((x as Error).message, 'bad'); } setBusy(false); };
  return <><h2>{p ? `Edit ${p.name}` : 'Add a product'}</h2><Form save={p ? 'Save product' : 'Add product'} cancel={close} onSave={async (d, f) => {
    if (busy) return 'Wait for the photos to finish uploading.';
    const x = await saveProduct(b.id, p?.id ?? null, { name: d.name, category: d.category || 'Other', price: d.price, floor: d.floor || d.price, stock: d.stock, description: d.description, details: d.details, sizes: d.sizes, colors, images, not_at: b.shops.map((s) => s.id).filter((s) => b.shops.length > 1 && !f.getAll('at').includes(s)) });
    if (!x.ok) return x.error; await refresh('products', 'product'); close(); toast(p ? 'Product saved' : 'Product added');
  }}><div className="field"><b>Photos</b><div className="shots">{images.map((u) => <div key={u}><img src={sized(u, 300)} alt="Product" /><button type="button" className="iconbtn rm" aria-label="Remove photo" onClick={() => setImages(images.filter((x) => x !== u))}><Icon n="x" s={18} /></button></div>)}{images.length < 6 && <div className="addp upl"><Icon n="camera" s={24} />{busy ? 'Uploading…' : 'Add photos'}<input type="file" accept="image/*" multiple aria-label="Add photos" disabled={busy} onChange={(e) => void add(e.target.files)} /></div>}</div></div>
    <Field label="Product name" name="name" maxLength={60} defaultValue={p?.name} placeholder="Wool Scarf" /><Field label="Category" name="category" maxLength={30} defaultValue={p?.category} placeholder="Accessories" list="cats" /><datalist id="cats">{cats.map((c) => <option key={c} value={c} />)}</datalist>
    <div className="pair"><Field label="Price (NPR)" name="price" inputMode="numeric" defaultValue={p?.price} placeholder="1200" /><Field label="Pieces in stock" name="stock" inputMode="numeric" defaultValue={p?.stock} placeholder="20" /></div>
    <Field label="Lowest price you accept (NPR)" name="floor" inputMode="numeric" defaultValue={p?.product_rules?.floor} hint="Only you see this. Leave it empty to never go below the listed price." />
    <Field label="Description" name="description" area={3} maxLength={600} defaultValue={p?.description} /><Field label="Sizes (optional)" name="sizes" defaultValue={p?.sizes.join(', ')} placeholder="S, M, L, XL" hint="Put a comma between sizes." />
    <div className="field"><b>Colours (optional)</b>{colors.map((c, i) => <div className="colorrow" key={i}><input type="color" aria-label="Colour" value={c.hex} onChange={(e) => setColors(colors.map((x, k) => (k === i ? { ...x, hex: e.target.value } : x)))} /><input aria-label="Colour name" placeholder="Name" maxLength={20} value={c.n} onChange={(e) => setColors(colors.map((x, k) => (k === i ? { ...x, n: e.target.value } : x)))} /><IconBtn i="x" label="Remove colour" onClick={() => setColors(colors.filter((_, k) => k !== i))} /></div>)}{colors.length < 10 && <Btn c="small ghost" i="plus" onClick={() => setColors([...colors, { n: '', hex: '#1f6f78' }])}>Add a colour</Btn>}</div>
    <Field label="Details (optional)" name="details" area={3} defaultValue={p?.details.join('\n')} hint="One on each line." />
    {b.shops.length > 1 && <fieldset><legend>Sold at</legend>{b.shops.map((s) => <label className="row" key={s.id}><input type="checkbox" role="switch" name="at" value={s.id} defaultChecked={!p?.not_at.includes(s.id)} /><span>{s.name}</span></label>)}</fieldset>}</Form>
    {p && <Btn c="quiet" i="trash-2" onClick={() => open('Remove product', <><h2>Remove {p.name}?</h2><p>Customers will no longer see it. Old orders keep their record.</p><Form save="Remove" danger cancel={close} onSave={async () => { const x = await removeProduct(b.id, p.id); if (!x.ok) return x.error; await refresh('products', 'product'); close(); toast('Product removed', 'info'); r.push('/shop'); }}><span /></Form></>)}>Remove this product</Btn>}</>;
}
