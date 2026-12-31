'use client';
import { use, useState } from 'react';
import { useApp } from '@/components/app';
import { ProductCard, ShareTo, StockBadge, useMessageShop } from '@/components/cards';
import { ProductForm } from '@/components/shop';
import { Btn, Empty, Icon, IconBtn, Page, ProductPic, Spin, useOverlay } from '@/components/ui';
import { useBiz, useProduct, useProducts } from '@/lib/data';
import { list, npr } from '@/lib/format';
export default function Product({ params }: { params: Promise<{ id: string }> }) {
  const { data: p, error } = useProduct(use(params).id), { data: b } = useBiz(p?.business_id), more = (useProducts(p?.business_id).data ?? []).filter((x) => x.id !== p?.id).slice(0, 4), { me } = useApp(), { open } = useOverlay(), talk = useMessageShop();
  const [col, setCol] = useState(''), [siz, setSiz] = useState(''), [view, setView] = useState(0);
  if (!p || !b) return <Page title="Product" back="/shop">{(p === undefined || (p && b === undefined)) && !error ? <Spin /> : <Empty i="shopping-bag" title="This product does not exist" text="It may have been removed."><Btn go="/shop">See shops</Btn></Empty>}</Page>;
  const own = b.owner_id === me.id, color = p.colors.find((c) => c.n === col) ?? p.colors[0], size = siz || (p.sizes.includes('M') ? 'M' : p.sizes[0]), variant = [size, color?.n].filter(Boolean).join(', ');
  const shots = p.images.length ? p.images.map((src, i) => ({ src, view: 'front', label: `Photo ${i + 1}` })) : p.art ? ['front', 'detail', 'hem'].map((v, i) => ({ src: undefined, view: v, label: ['Front', 'Close-up', 'Fabric'][i] })) : [{ src: undefined, view: 'front', label: 'Picture' }], shot = shots[Math.min(view, shots.length - 1)];
  const share = () => open('Share product', <ShareTo title={`Share ${p.name}`} send={{ kind: 'product', pid: p.id, variant, biz: b.id }} />);
  return <Page c="widepage" back={own ? '/shop' : `/shop/${b.id}`} title={p.name} sub={`${b.name} · ${p.category}`} right={<IconBtn i="share-2" label="Share in a chat" onClick={share} />}>
    <div className="pdetail"><div className="gallery"><div className="mainpic"><ProductPic p={p} color={color?.hex} view={shot.view} src={shot.src} /></div>{shots.length > 1 && <div className="thumbs">{shots.map((x, i) => <button key={i} type="button" aria-label={x.label} aria-pressed={shot === x} onClick={() => setView(i)}><ProductPic p={p} color={color?.hex} view={x.view} src={x.src} /></button>)}</div>}</div>
    <div className="info"><p className="bigprice">{npr(p.price)}</p>{p.archived ? <p className="note">This product is no longer for sale.</p> : <StockBadge p={p} />}{p.description && <p className="desc">{p.description}</p>}<p className="hint"><Icon n="map-pin" s={18} /> <span>{list(b.shops.filter((s) => !p.not_at.includes(s.id)).map((s) => s.name))}</span></p>
      {color && <fieldset><legend>Colour: {color.n}</legend><div className="swatches">{p.colors.map((c) => <button key={c.n} type="button" style={{ '--c': c.hex } as React.CSSProperties} aria-pressed={c === color} aria-label={c.n} onClick={() => setCol(c.n)} />)}</div></fieldset>}
      {size && <fieldset><legend>Size: {size}</legend><div className="chips">{p.sizes.map((s) => <button key={s} type="button" className="chip" aria-pressed={s === size} onClick={() => setSiz(s)}>{s}</button>)}</div></fieldset>}
      {own ? <div className="ownerbox"><h2>Only you can see this</h2><dl><div><dt>Lowest price you accept</dt><dd>{npr(p.product_rules?.floor ?? p.price)}</dd></div><div><dt>Pieces in stock</dt><dd>{p.stock}</dd></div></dl><div className="acts"><Btn i="pencil" onClick={() => open('Edit product', <ProductForm b={b} p={p} />)}>Edit product</Btn><Btn c="ghost" i="share-2" onClick={share}>Share in a chat</Btn></div></div>
        : !p.archived && <><div className="acts buy"><Btn i="message-circle" onClick={() => talk(b.id, p.id, variant)}>Inquire Now</Btn><Btn c="ghost" i="share-2" onClick={share}>Share in a chat</Btn></div><p className="hint">{p.stock ? 'Ask about sizes, delivery or a bulk price.' : 'Out of stock. You can still ask when it is coming back.'}</p></>}
      {p.details.length > 0 && <><h2>Details</h2><ul className="ticks">{p.details.map((d) => <li key={d}><Icon n="check" s={17} /> {d}</li>)}</ul></>}</div></div>
    {more.length > 0 && <><h2>More from this shop</h2><div className="products four">{more.map((x) => <ProductCard key={x.id} p={x} />)}</div></>}</Page>;
}
