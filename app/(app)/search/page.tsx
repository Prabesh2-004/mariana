'use client';
import { useEffect, useState } from 'react';
import useSWR from 'swr';
import { useApp } from '@/components/app';
import { Avatar, Empty, Icon, Page, ProductPic, Row, Search, Spin } from '@/components/ui';
import { useAllBiz, useChats, useDocs, useHubs } from '@/lib/data';
import { npr } from '@/lib/format';
import { db } from '@/lib/supabase';
import type { Product } from '@/lib/types';
import { findPeople } from '@/app/actions/social';
export default function Find() {
  const { biz, T, me } = useApp(), [q, setQ] = useState(''), [s, setS] = useState(''), hit = (...x: (string | null | undefined)[]) => x.join(' ').toLowerCase().includes(s), on = s.length > 1;
  useEffect(() => { const t = setTimeout(() => setS(q.trim().toLowerCase()), 250); return () => clearTimeout(t); }, [q]);
  const chats = useChats(biz?.id ?? null).data ?? [], shops = useAllBiz().data ?? [], hubs = useHubs().data ?? [], docs = useDocs(biz?.id ?? null).data ?? [];
  const { data: far } = useSWR(on ? ['find', s, biz?.id] : null, async () => { const w = s.replace(/[%_,()*\\"]/g, ''); let pq = db.from('products').select('*').eq('archived', false).ilike('name', `%${w}%`).limit(10); if (biz) pq = pq.eq('business_id', biz.id); const [p, u] = await Promise.all([pq, biz ? null : findPeople(s)]); return { products: (p.data ?? []) as Product[], people: u?.ok ? u.data : [] }; });
  const groups = on ? ([['Chats', chats.filter((c) => hit(c.name, c.handle, c.last_text)).map((c) => <Row key={c.id} go={`/chat/${c.id}`} pic={<Avatar name={c.name} url={c.pic} color={c.color} />} title={c.name} sub={c.last_text} />)], ['People', (far?.people ?? []).map((p) => <Row key={p.id} go={`/u/${p.handle}`} pic={<Avatar name={p.name} url={p.avatar_url} />} title={p.name} sub={`@${p.handle}`} />)], ['Shops', biz ? [] : shops.filter((b) => b.owner_id !== me.id && hit(b.name, b.handle, b.category, b.bio)).map((b) => <Row key={b.id} go={`/shop/${b.id}`} pic={<Avatar name={b.name} url={b.logo_url} color={b.color} />} title={b.name} sub={b.category} />)], ['Products', (far?.products ?? []).map((p) => <Row key={p.id} go={`/product/${p.id}`} pic={<span className="thumb"><ProductPic p={p} /></span>} title={p.name} sub={npr(p.price)} />)], ['Hubs', hubs.filter((h) => hit(h.name, h.topic, h.description)).map((h) => <Row key={h.id} go={`/hub/${h.id}`} i="users" title={h.name} sub={h.topic} />)], ['Documents', docs.filter((d) => hit(d.name, d.folder)).map((d) => <Row key={d.id} go={`/doc/${d.id}`} i="file-text" title={d.name} sub={d.folder} />)]] as const).filter(([, l]) => l.length) : [];
  return <Page title={T('Search')} back="/home"><Search value={q} set={setQ} label={biz ? 'Chats, products, documents' : 'People, shops, products, Hubs'} />{groups.map(([t, l]) => <section key={t}><h2>{t}</h2><div className="card list">{l}</div></section>)}{on && !groups.length && (far ? <Empty i="search" title="Nothing found" text={`No results for “${q}”.`} /> : <Spin />)}{!on && <p className="hint"><Icon n="search" s={18} /> Type at least two letters.</p>}</Page>;
}
