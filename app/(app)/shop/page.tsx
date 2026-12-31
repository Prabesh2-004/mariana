'use client';
import { useState } from 'react';
import { useApp } from '@/components/app';
import { ShopView } from '@/components/shop';
import { Avatar, Badge, Chips, Empty, Failed, Page, Row, Search, Spin } from '@/components/ui';
import { useAllBiz, useFollows } from '@/lib/data';
export default function Shops() {
  const { biz, me, T } = useApp(), { data, error, mutate } = useAllBiz(), follows = useFollows().data ?? [], [q, setQ] = useState(''), [tab, setTab] = useState('All'), s = q.trim().toLowerCase();
  if (biz) return <ShopView b={biz} key={biz.id} />;
  const list = (data ?? []).filter((b) => b.owner_id !== me.id && (tab === 'All' || (tab === 'Following' ? follows.includes(b.id) : b.category === tab)) && (!s || [b.name, b.handle, b.category, b.bio, ...b.shops.map((x) => x.address)].join(' ').toLowerCase().includes(s)));
  return <Page title={T('Shops')} sub="Look around, ask a question or follow a shop."><div className="filters"><Search value={q} set={setQ} label="Search shops or places" /><Chips items={['All', 'Following', ...new Set((data ?? []).filter((b) => b.owner_id !== me.id).map((b) => b.category))]} on={tab} set={setTab} /></div>
    {!data ? error ? <Failed retry={() => mutate()} /> : <Spin /> : list.length ? <div className="card list">{list.map((b) => <Row key={b.id} go={`/shop/${b.id}`} pic={<Avatar name={b.name} url={b.logo_url} color={b.color} c="lg" />} title={b.name} sub={<>{b.category} · {b.shops[0]?.address}</>} end={follows.includes(b.id) ? <Badge k="ok">Following</Badge> : undefined} />)}</div> : <Empty i="store" title="No shops here" text={s ? 'Try another word.' : 'New shops will show up here.'} />}</Page>;
}
