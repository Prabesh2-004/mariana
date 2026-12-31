'use client';
import { use } from 'react';
import useSWR from 'swr';
import { useRouter } from 'next/navigation';
import { useApp } from '@/components/app';
import { SafetyRows } from '@/components/cards';
import { Avatar, Btn, Empty, Page, Row, Spin, useOverlay } from '@/components/ui';
import { seen } from '@/lib/format';
import { db } from '@/lib/supabase';
import type { Biz, Profile } from '@/lib/types';
import { startDirect } from '@/app/actions/chat';
export default function Person({ params }: { params: Promise<{ handle: string }> }) {
  const handle = decodeURIComponent(use(params).handle), { me, biz, use: act } = useApp(), { toast } = useOverlay(), r = useRouter();
  const { data: p } = useSWR(['user', handle], async () => (await db.from('profiles').select('*').eq('handle', handle).maybeSingle()).data as Profile | null), { data: shops } = useSWR(p ? ['theirs', p.id] : null, async () => ((await db.from('businesses').select('*').eq('owner_id', p!.id)).data ?? []) as Biz[]);
  if (!p) return <Page title="Profile" back="/home">{p === null ? <Empty i="user" title="Profile not available" text="This person may have a private profile or a new handle." /> : <Spin />}</Page>;
  return <Page title="Profile" back="/home"><section className="idcard"><div className="idmain"><Avatar name={p.name} url={p.avatar_url} c="xxl" /><div><h1>{p.name}</h1><p className="handle">@{p.handle}</p><p>{p.bio}</p>{p.last_seen_at && <p>{seen(p.last_seen_at)}</p>}{p.id !== me.id && <div className="acts"><Btn c="light" i="message-circle" onClick={async () => { const x = await startDirect(p.id); if (!x.ok) return toast(x.error, 'bad'); if (biz) act(null); r.push(`/chat/${x.data}`); }}>Message</Btn></div>}</div></div></section>
    {(p.city || p.phone_public) && <dl className="card sumlist">{p.city && <div><dt>City</dt><dd>{p.city}</dd></div>}{p.phone_public && <div><dt>Phone</dt><dd>{p.phone_public}</dd></div>}</dl>}{!!shops?.length && <><h2>Runs</h2><div className="card list">{shops.map((b) => <Row key={b.id} go={`/shop/${b.id}`} pic={<Avatar name={b.name} url={b.logo_url} color={b.color} />} title={b.name} sub={b.category} />)}</div></>}{p.id !== me.id && <div className="card list"><SafetyRows user={p.id} name={p.name.split(' ')[0]} /></div>}</Page>;
}
