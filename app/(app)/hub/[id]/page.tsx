'use client';
import { use, useState } from 'react';
import useSWR from 'swr';
import { useRouter } from 'next/navigation';
import { useApp } from '@/components/app';
import { ReportForm } from '@/components/cards';
import { Avatar, Btn, Empty, Field, Form, Page, Row, Scene, Spin, useOverlay } from '@/components/ui';
import { refresh, useHubs, useThreads } from '@/lib/data';
import { ago, plural } from '@/lib/format';
import { db } from '@/lib/supabase';
import { deleteHub, joinHub, startThread } from '@/app/actions/social';
import type { Profile } from '@/lib/types';
export default function Hub({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params), { data } = useHubs(), h = data?.find((x) => x.id === id), { open, toast } = useOverlay(), { data: threads } = useThreads(id);
  const { data: people } = useSWR(h?.joined ? ['members', id] : null, async () => ((await db.from('hub_members').select('role, profiles(id,name,handle,avatar_url)').eq('hub_id', id).limit(30)).data ?? []) as unknown as { role: string; profiles: Profile | null }[]);
  const { me } = useApp(), { data: creator } = useSWR(['hubcreator', id], async () => (await db.from('hubs').select('created_by').eq('id', id).maybeSingle()).data?.created_by as string | undefined);
  if (!h) return <Page title="Hub" back="/hubs">{data ? <Empty i="users" title="Hub not found" text="It may have been removed." /> : <Spin />}</Page>;
  const join = async () => { const r = await joinHub(id, !h.joined); toast(r.ok ? (h.joined ? `You left ${h.name}` : `You joined ${h.name}`) : r.error, r.ok ? 'ok' : 'bad'); void refresh('hubs', 'members'); };
  return <Page back="/hubs" title={h.name} sub={`${h.topic} · ${plural(h.members, 'member')}`} right={<Btn c={h.joined ? 'ghost' : ''} onClick={join}>{h.joined ? 'Leave' : 'Join'}</Btn>}><div className="hubcover"><Scene url={h.image_url} art={h.art} wide /></div>{h.description && <p className="about">{h.description}</p>}
    <div className="cols hubcols"><div><h2>Discussions</h2>{h.joined && <Btn i="plus" c="ghost" onClick={() => open('New discussion', <NewThread hub={id} />)}>Start a discussion</Btn>}{!threads ? <Spin /> : <div className="card list">{threads.map((t) => { const last = [...t.posts].sort((a, b) => a.created_at.localeCompare(b.created_at)).at(-1); return <Row key={t.id} go={`/thread/${t.id}`} pic={<Avatar name={last?.author_name ?? t.title} />} title={t.title} sub={<>{plural(t.posts.length, 'post')} · {ago(t.last_at)}<span className="prev">{last?.text}</span></>} />; })}{!threads.length && <Empty i="message-circle" title="No discussions yet" text={h.joined ? 'Start the first one.' : 'Join to start one.'} />}</div>}</div>
    {h.joined && <div><h2>Members</h2><div className="card list">{(people ?? []).filter((p) => p.profiles).map((p) => <Row key={p.profiles!.id} go={`/u/${p.profiles!.handle}`} pic={<Avatar name={p.profiles!.name} url={p.profiles!.avatar_url} />} title={p.profiles!.name} sub={p.role === 'organiser' ? 'Organiser' : 'Member'} />)}</div></div>}</div>
    {creator === me.id ? <Btn c="quiet" i="trash-2" onClick={() => open('Delete Hub', <DeleteHub id={id} name={h.name} />)}>Delete this Hub</Btn> : <Btn c="quiet" i="flag" onClick={() => open('Report', <ReportForm type="hub" id={id} name="this Hub" />)}>Report this Hub</Btn>}</Page>;
}
function DeleteHub({ id, name }: { id: string; name: string }) {
  const { close, toast } = useOverlay(), r = useRouter(), [busy, setBusy] = useState(false);
  const go = async () => { setBusy(true); const x = await deleteHub(id); setBusy(false); if (!x.ok) return toast(x.error, 'bad'); close(); r.replace('/hubs'); toast(`${name} was deleted`); void refresh('hubs'); };
  return <><h2>Delete {name}?</h2><p>This removes the Hub and all its discussions for every member. It cannot be undone.</p><div className="two"><Btn c="ghost" onClick={close}>Keep it</Btn><Btn c="danger" busy={busy} onClick={() => void go()}>Delete</Btn></div></>;
}
function NewThread({ hub }: { hub: string }) {
  const { biz } = useApp(), { close } = useOverlay(), r = useRouter();
  return <><h2>Start a discussion</h2><Form save="Post" cancel={close} onSave={async (d) => { const x = await startThread(hub, d.title, d.body, biz?.id); if (!x.ok) return x.error; await refresh('threads'); close(); r.push(`/thread/${x.data}`); }}><Field label="Title" name="title" maxLength={80} /><Field label="What do you want to say?" name="body" area={4} maxLength={1000} /></Form></>;
}
