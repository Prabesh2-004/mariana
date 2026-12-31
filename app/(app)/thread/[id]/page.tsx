'use client';
import { use, useState } from 'react';
import useSWR from 'swr';
import { useApp } from '@/components/app';
import { ReportForm } from '@/components/cards';
import { Avatar, Btn, Empty, Icon, IconBtn, Page, Spin, useOverlay } from '@/components/ui';
import { refresh, useHubs } from '@/lib/data';
import { ago } from '@/lib/format';
import { db } from '@/lib/supabase';
import { joinHub, removePost, reply } from '@/app/actions/social';
type T = { id: string; hub_id: string; title: string; hubs: { name: string }; posts: { id: string; author_id: string | null; author_name: string; text: string; created_at: string; businesses: { logo_url: string | null; color: string } | null }[] };
export default function Thread({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params), { me, biz } = useApp(), { open, toast } = useOverlay(), [text, setText] = useState(''), hubs = useHubs().data;
  const { data: t } = useSWR(['thread', id], async () => (await db.from('threads').select('id,hub_id,title,hubs(name),posts(id,author_id,author_name,text,created_at,businesses(logo_url,color))').eq('id', id).order('created_at', { referencedTable: 'posts' }).maybeSingle()).data as unknown as T | null, { refreshInterval: 15000 });
  if (!t) return <Page title="Discussion" back="/hubs">{t === null ? <Empty i="message-circle" title="Discussion not found" text="It may have been removed." /> : <Spin />}</Page>;
  const joined = hubs?.find((h) => h.id === t.hub_id)?.joined;
  return <Page title={t.title} sub={t.hubs.name} back={`/hub/${t.hub_id}`} c="thread"><div className="posts">{t.posts.map((p) => <article className="post" key={p.id}><Avatar name={p.author_name} url={p.businesses?.logo_url} color={p.businesses?.color} /><div className="card"><header><span><b>{p.author_name}</b> <small>{ago(p.created_at)}</small></span>{p.author_id === me.id ? <IconBtn i="trash-2" label="Delete my post" onClick={async () => { const r = await removePost(p.id); if (!r.ok) toast(r.error, 'bad'); void refresh('thread', 'threads'); }} /> : <IconBtn i="flag" label="Report this post" onClick={() => open('Report', <ReportForm type="post" id={p.id} name="this post" />)} />}</header><p style={{ whiteSpace: 'pre-wrap' }}>{p.text}</p></div></article>)}</div>
    {joined ? <form className="composer inpage" onSubmit={async (e) => { e.preventDefault(); const x = text.trim(); if (!x) return; setText(''); const r = await reply(id, x, biz?.id).catch(() => ({ ok: false as const, error: 'We could not reach the server.' })); if (!r.ok) { toast(r.error, 'bad'); setText(x); } void refresh('thread', 'threads'); }}><input value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} autoComplete="off" placeholder="Add to the discussion" aria-label="Add to the discussion" /><button className="iconbtn fill" aria-label="Post"><Icon n="send" /></button></form> : <div className="note"><Icon n="users" s={18} /> <span className="grow">Join this Hub to take part.</span><Btn c="small" onClick={async () => { await joinHub(t.hub_id, true); void refresh('hubs'); }}>Join</Btn></div>}</Page>;
}
