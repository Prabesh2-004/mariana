'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useApp } from './app';
import { Avatar, Badge, Btn, Empty, Field, Form, Icon, ProductPic, Row, Spin, useOverlay } from './ui';
import { npr } from '@/lib/format';
import type { Order, Product } from '@/lib/types';
import { refresh, useChats, useOrder } from '@/lib/data';
import { sendMessage, settleOrder, startShop } from '@/app/actions/chat';
import { block, blockShop, report } from '@/app/actions/social';
import { useRouter } from 'next/navigation';

export const StockBadge = ({ p }: { p: Product }) => (p.stock === 0 ? <Badge k="bad">Out of stock</Badge> : p.stock < 6 ? <Badge k="warn">Only {p.stock} left</Badge> : <Badge k="ok">In stock</Badge>);
export const ProductCard = ({ p }: { p: Product }) => <Link href={`/product/${p.id}`} className={`pcard ${p.stock ? '' : 'out'}`}><ProductPic p={p} /><span className="pmeta"><b>{p.name}</b><span className="price">{npr(p.price)}</span><StockBadge p={p} /></span></Link>;
export const ProductRows = ({ items, pick }: { items: Product[]; pick: (p: Product) => void }) => <div className="picklist">{items.map((p) => <Row key={p.id} pic={<span className="thumb"><ProductPic p={p} /></span>} title={p.name} sub={npr(p.price)} onClick={() => pick(p)} end={null} />)}{!items.length && <Empty i="shopping-bag" title="No products yet" text="There is nothing to choose from." />}</div>;
export const firstVariant = (p: Product) => [p.sizes.includes('M') ? 'M' : p.sizes[0], p.colors[0]?.n].filter(Boolean).join(', ');

const STATUS = { awaiting: ['Awaiting shop confirmation', 'warn'], offered: ['Waiting for the customer', 'warn'], confirmed: ['Confirmed', 'ok'], rejected: ['Declined', 'bad'] } as const;
export function OrderCard({ o, chat }: { o: Order; chat?: boolean }) {
  const { me } = useApp(), { open, close, toast } = useOverlay(), [busy, setBusy] = useState(false);
  const owner = o.businesses?.owner_id === me.id, saved = (o.list - o.unit) * o.qty, p = o.products, floor = p?.product_rules?.floor, mine = owner ? o.status === 'awaiting' : o.status === 'offered';
  const done = () => refresh('orders', 'order', 'msgs', 'products', 'product', 'docs');
  const yes = async () => { setBusy(true); const r = await settleOrder(o.id, true); setBusy(false); toast(r.ok ? `Order ${o.code} confirmed and saved to Vault` : r.error, r.ok ? 'ok' : 'bad'); void done(); };
  const no = () => open('Decline order', <><h2>Decline order {o.code}?</h2><p>{owner ? 'The customer will see the reason in the chat.' : 'The shop will be told.'}</p><Form save="Decline order" danger cancel={close} onSave={async (d) => { const r = await settleOrder(o.id, false, d.reason); if (!r.ok) return r.error; close(); toast(`Order ${o.code} declined`, 'info'); void done(); }}>
    {owner && <fieldset className="radios"><legend className="sr">Reason</legend>{['Not enough stock', 'Cannot offer this price', 'Need more details from the customer'].map((r, i) => <label className="row" key={r}><input type="radio" name="reason" value={r} defaultChecked={!i} /><span>{r}</span></label>)}</fieldset>}</Form></>);
  return <article className="order"><header><Icon n="receipt" s={18} /><b>Order summary</b><span>{o.code}</span></header>
    <div className="oitem"><span className="thumb">{p ? <ProductPic p={p} color={p.colors.find((c) => o.variant.includes(c.n))?.hex} /> : <span className="lic"><Icon n="package" /></span>}</span><div><b>{o.product_name}</b><small>{o.variant}</small></div></div>
    <dl><div><dt>Quantity</dt><dd>{o.qty}</dd></div><div><dt>Unit price</dt><dd>{saved > 0 && <s>{npr(o.list)}</s>} {npr(o.unit)}</dd></div>{saved > 0 && <div><dt>{owner ? 'Discount given' : 'You save'}</dt><dd>{npr(saved)}</dd></div>}<div className="total"><dt>Subtotal</dt><dd>{npr(o.qty * o.unit)}</dd></div></dl>
    <p className="ostatus"><Badge k={STATUS[o.status][1]}>{o.status === 'offered' && !owner ? 'Waiting for your answer' : STATUS[o.status][0]}</Badge></p>{o.reason && <p className="reason">Reason: {o.reason}</p>}
    {mine && owner && floor !== undefined && <p className="rulecheck" style={o.unit < floor ? { color: 'var(--bad)' } : undefined}><Icon n={o.unit < floor ? 'triangle-alert' : 'shield-check'} s={17} /> {npr(o.unit)} is {o.unit === floor ? 'at' : o.unit > floor ? 'above' : 'below'} your {npr(floor)} lowest price</p>}
    {mine && <div className="two"><Btn c="ghost" onClick={no}>Decline</Btn><Btn busy={busy} onClick={yes}>{owner ? 'Confirm' : 'Accept'}</Btn></div>}
    {!chat && o.conv_id && <Btn c="quiet" go={`/chat/${o.conv_id}`}>Open the chat</Btn>}</article>;
}
export function OrderById({ id }: { id: string }) { const { data } = useOrder(id); return data ? <OrderCard o={data} chat /> : data === null ? <p>This order was removed.</p> : <Spin />; }

export function ShareTo({ title, send }: { title: string; send: Parameters<typeof sendMessage>[1] & { biz?: string } }) {
  const { biz } = useApp(), { close, toast } = useOverlay(), r = useRouter(), { biz: only, ...m } = send;
  const chats = (useChats(biz?.id ?? null).data ?? []).filter((c) => !only || c.kind === 'direct' || c.business_id === only);
  return <><h2>{title}</h2><p>Choose a chat.</p><div className="picklist">{chats.map((c) => <Row key={c.id} pic={<Avatar name={c.name} url={c.pic} color={c.color} />} title={c.name} sub={`@${c.handle}`} end={null} onClick={async () => { const x = await sendMessage(c.id, m); if (!x.ok) return toast(x.error, 'bad'); close(); r.push(`/chat/${c.id}`); toast('Shared'); }} />)}{!chats.length && <Empty i="message-circle" title="No chats yet" text="Start a chat first, then share." />}</div></>;
}

/* ---------- Report and block ---------- */
export function ReportForm({ type, id, name }: { type: string; id: string; name: string }) {
  const { close, toast } = useOverlay();
  return <><h2>Report {name}</h2><p>We will review it. They are not told who reported them.</p><Form save="Send report" cancel={close} onSave={async (d) => { const r = await report(type, id, d.reason, d.note); if (!r.ok) return r.error; close(); toast('Thank you. Your report was sent'); }}>
    <fieldset className="radios"><legend className="sr">Reason</legend>{['Scam or fake shop', 'Spam', 'Rude or threatening', 'Not suitable', 'Something else'].map((r, i) => <label className="row" key={r}><input type="radio" name="reason" value={r} defaultChecked={!i} /><span>{r}</span></label>)}</fieldset><Field label="Anything to add? (optional)" name="note" area={3} maxLength={500} /></Form></>;
}
export function BlockConfirm({ user, biz, name }: { user?: string; biz?: string; name: string }) {
  const { close, toast } = useOverlay(), r = useRouter();
  return <><h2>Block {name}?</h2><p>You will not be able to message each other or see each other&rsquo;s profile and stories. You can undo this in Settings.</p><Form save="Block" danger cancel={close} onSave={async () => { const x = user ? await block(user, true) : await blockShop(biz!); if (!x.ok) return x.error; await refresh('chats', 'stories', 'bizs', 'biz'); close(); toast(`${name} is blocked`, 'info'); r.push('/home'); }}><span /></Form></>;
}
export function SafetyRows({ user, biz, name }: { user?: string; biz?: string; name: string }) {
  const { open } = useOverlay();
  return <><Row i="flag" title={`Report ${name}`} end={null} onClick={() => open('Report', <ReportForm type={biz ? 'business' : 'user'} id={(biz ?? user)!} name={name} />)} /><Row i="ban" c="danger" title={`Block ${name}`} end={null} onClick={() => open('Block', <BlockConfirm user={biz ? undefined : user} biz={biz} name={name} />)} /></>;
}

export const Table = ({ rows }: { rows: string[][] }) => <table><thead><tr>{rows[0]?.map((x, i) => <th key={i}>{x}</th>)}</tr></thead><tbody>{rows.slice(1).map((r, i) => <tr key={i} className={r[0]?.startsWith('Total') ? 'tot' : ''}>{r.map((x, k) => <td key={k}>{x}</td>)}</tr>)}</tbody></table>;
/* Opens the chat with a shop. Shopping is always done as yourself, not as a business. */
export function useMessageShop() {
  const { toast, close } = useOverlay(), r = useRouter(), { use: set, biz } = useApp();
  return async (bizId: string, pid?: string, variant?: string) => { const x = await startShop(bizId, pid, variant); if (!x.ok) return toast(x.error, 'bad'); if (biz) set(null); close(); r.push(`/chat/${x.data}`); };
}
