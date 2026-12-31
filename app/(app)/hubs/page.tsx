'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useApp } from '@/components/app';
import { Badge, Btn, Chips, Empty, Failed, Field, Form, Icon, IconBtn, Page, Scene, Search, Spin, useOverlay } from '@/components/ui';
import { refresh, useHubs } from '@/lib/data';
import { plural } from '@/lib/format';
import { uploadPhoto } from '@/lib/upload';
import { createHub, joinHub } from '@/app/actions/social';
export default function Hubs() {
  const { T } = useApp(), { open, toast } = useOverlay(), { data, error, mutate } = useHubs(), [q, setQ] = useState(''), [f, setF] = useState('All'), s = q.trim().toLowerCase(), l = (data ?? []).filter((h) => (f === 'All' || (f === 'Joined' ? h.joined : h.topic === f)) && (!s || (h.name + h.description + h.topic).toLowerCase().includes(s)));
  return <Page title={T('Hubs')} sub="Groups built around a topic, a trade or a place." right={<IconBtn i="plus" label="Start a Hub" c="fill" onClick={() => open('Start a Hub', <NewHub />)} />}><div className="filters"><Search value={q} set={setQ} label="Search Hubs" /><Chips items={['All', 'Joined', ...new Set((data ?? []).map((h) => h.topic))]} on={f} set={setF} /></div>
    {!data ? error ? <Failed retry={() => mutate()} /> : <Spin /> : <div className="hubs">{l.map((h) => <article className="hub" key={h.id}><Link href={`/hub/${h.id}`}><span className="hpic"><Scene url={h.image_url} art={h.art} /></span><span className="grow"><b>{h.name}</b>{h.description && <span>{h.description}</span>}<small>{h.topic} · {plural(h.members, 'member')}</small></span></Link>{h.joined ? <Badge k="ok">Joined</Badge> : <Btn c="ghost" onClick={async () => { const r = await joinHub(h.id, true); toast(r.ok ? `You joined ${h.name}` : r.error, r.ok ? 'ok' : 'bad'); void refresh('hubs'); }}>Join</Btn>}</article>)}{!l.length && <Empty i="users" title="No Hubs found" text={s ? 'Try another word or topic.' : 'Start the first one.'} />}</div>}</Page>;
}
function NewHub() {
  const { close, toast } = useOverlay(), r = useRouter(), [img, setImg] = useState(''), [busy, setBusy] = useState(false);
  return <><h2>Start a Hub</h2><p>Anyone can find it and join.</p><Form save="Create Hub" cancel={close} onSave={async (d) => { if (busy) return 'Wait for the photo to finish uploading.'; const x = await createHub({ name: d.name, topic: d.topic, description: d.description, image: img || null }); if (!x.ok) return x.error; await refresh('hubs'); close(); r.push(`/hub/${x.data}`); }}><Field label="Name" name="name" maxLength={40} placeholder="Shivapuri Weekend Hikers" /><Field label="Topic" name="topic" maxLength={30} placeholder="Outdoors" /><Field label="What is it about?" name="description" area={3} maxLength={200} />
    <div className="upl btn ghost"><Icon n="camera" s={18} /><span>{busy ? 'Uploading…' : img ? 'Photo added. Change it' : 'Add a photo (optional)'}</span><input type="file" accept="image/*" aria-label="Choose a photo" onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; setBusy(true); try { setImg(await uploadPhoto(f)); } catch (x) { toast((x as Error).message, 'bad'); } setBusy(false); }} /></div></Form></>;
}
