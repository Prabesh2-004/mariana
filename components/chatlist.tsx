'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Accounts, useApp } from './app';
import { Avatar, Badge, Btn, Empty, Failed, Icon, IconBtn, Row, Search, Spin, Twin, useOverlay } from './ui';
import { PulseRow } from './pulse';
import { useAllBiz, useChats, useNotes, useOrders } from '@/lib/data';
import { listWhen, online } from '@/lib/format';
import type { Chat } from '@/lib/types';
import { findPeople } from '@/app/actions/social';
import { startDirect, startShop } from '@/app/actions/chat';

const KIND: Record<string, string> = { product: 'Shared a product', order: 'Order summary', voice: 'Voice message', image: 'Photo', doc: 'Document' };
const line = (c: Chat, biz: boolean) => (c.last_twin && biz ? 'Twin: ' : c.last_mine ? 'You: ' : '') + (KIND[c.last_kind] ?? c.last_text);
let listTop = 0; // where the list was scrolled to, so opening a chat beside it does not lose the place
/* The list of chats: the whole screen on a phone, the left half on a computer. */
export function ChatList({ active }: { active?: string }) {
  const { T, biz, me, face } = useApp(), { open } = useOverlay(), [q, setQ] = useState(''), { data, error, mutate } = useChats(biz?.id ?? null), alerts = (useNotes(biz?.id ?? null).data ?? []).filter((n) => !n.read).length;
  const wait = (useOrders(me.id, biz?.id ?? null).data ?? []).filter((o) => o.status === (biz ? 'awaiting' : 'offered')).length, s = q.trim().toLowerCase();
  const list = (data ?? []).filter((c) => !s || (c.name + c.handle + c.last_text).toLowerCase().includes(s));
  const pane = useRef<HTMLElement>(null), ready = !!data;
  useEffect(() => { if (ready && pane.current) pane.current.scrollTop = listTop; }, [ready]);
  return <section className="listpane" aria-label="Chats" ref={pane} onScroll={(e) => { listTop = e.currentTarget.scrollTop; }}>
    <header className="lhead"><div className="grow"><h1>{T('Chats')}</h1></div>{biz && <Link href="/twin" className="iconbtn twinbtn" aria-label={`Mariana Twin is ${biz.twin_on ? 'on' : 'off'}`}><Twin s={28} on={biz.twin_on} /><i className={`st ${biz.twin_on ? 'on' : ''}`} /></Link>}
      <IconBtn i="search" label="Search" go="/search" /><IconBtn i="bell" label={`Notifications, ${alerts} unread`} go="/notifications">{alerts > 0 && <i className="dot">{alerts}</i>}</IconBtn>{!biz && <IconBtn i="message-square-plus" label="New message" onClick={() => open('New message', <NewMessage />)} />}</header>
    <button type="button" className="whobtn mobonly" aria-label={`Using ${face.name}. Change account`} onClick={() => open('Switch account', <><h2>Switch account</h2><div className="menu"><Accounts /></div></>)}><Avatar name={face.name} url={face.pic} color={face.color} c="xs" /><span>{face.name}</span><Icon n="chevron-down" s={18} /></button>
    <div className="lsec"><Search value={q} set={setQ} label={biz ? 'Search customers' : 'Search chats'} /></div>
    {wait > 0 && <Link href="/orders" className="needs"><Icon n="package" s={22} /><b className="grow">{wait} {wait === 1 ? 'order needs' : 'orders need'} your answer</b><Icon n="chevron-right" s={18} /></Link>}
    <PulseRow />
    {!data ? error ? <Failed retry={() => mutate()} /> : <Spin /> : <div className="convs">{list.map((c) => <Link key={c.id} href={`/chat/${c.id}`} className={`conv ${c.unread ? 'unread' : ''}`} aria-current={c.id === active ? 'true' : undefined}><Avatar name={c.name} url={c.pic} color={c.color}>{(c.kind === 'direct' || biz) && online(c.last_seen_at) && <i className="on" />}</Avatar>
      <span className="grow"><span className="r1"><b>{c.name}</b>{c.kind === 'shop' && !biz && <Badge>Shop</Badge>}<time dateTime={c.last_at}>{listWhen(c.last_at)}</time></span><span className="r2"><span>{line(c, !!biz)}</span>{c.muted && <Icon n="bell" s={15} />}{c.unread > 0 && <i className={`count ${c.muted ? 'muted' : ''}`}>{c.unread}</i>}</span></span></Link>)}
      {!list.length && (s ? <Empty i="search" title="Nothing found" text={`No chat matches “${q}”.`} /> : biz ? <Empty i="message-circle" title="No chats yet" text={`Customers who write to ${biz.name} will show up here.`}><Btn c="ghost small" go="/shop">Open your shop</Btn></Empty> : <Empty i="message-circle" title="No chats yet" text="Find a friend by name or handle, or say hello to a shop."><Btn c="small" onClick={() => open('New message', <NewMessage />)}>New message</Btn><Btn c="ghost small" go="/shop">Look at shops</Btn></Empty>)}</div>}
  </section>;
}
function NewMessage() {
  const { me } = useApp(), { close, toast } = useOverlay(), r = useRouter(), [q, setQ] = useState(''), [people, setPeople] = useState<{ id: string; name: string; handle: string; avatar_url: string | null; city: string }[] | null>(null), s = q.trim().toLowerCase();
  const shops = (useAllBiz().data ?? []).filter((b) => b.owner_id !== me.id && (s.length > 1 ? (b.name + b.handle).toLowerCase().includes(s.replace('@', '')) : true)).slice(0, 5);
  useEffect(() => { if (s.length < 2) return setPeople(null); let on = true; const t = setTimeout(async () => { const x = await findPeople(s); if (on) setPeople(x.ok ? x.data : []); }, 300); return () => { on = false; clearTimeout(t); }; }, [s]);
  const go = async (x: Awaited<ReturnType<typeof startDirect>>) => { if (!x.ok) return toast(x.error, 'bad'); close(); r.push(`/chat/${x.data}`); };
  return <><h2>New message</h2><Search value={q} set={setQ} label="Name or @handle" /><div className="picklist">{people?.map((p) => <Row key={p.id} pic={<Avatar name={p.name} url={p.avatar_url} />} title={p.name} sub={`@${p.handle}${p.city ? ` · ${p.city}` : ''}`} end={null} onClick={async () => go(await startDirect(p.id))} />)}{people && !people.length && <p className="hint">No people found. They may have turned off search in their privacy settings.</p>}
    {shops.length > 0 && <h3>Shops</h3>}{shops.map((b) => <Row key={b.id} pic={<Avatar name={b.name} url={b.logo_url} color={b.color} />} title={b.name} sub={b.category} end={null} onClick={async () => go(await startShop(b.id))} />)}</div></>;
}
