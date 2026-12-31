'use client';
import { use, useState } from 'react';
import useSWR from 'swr';
import { ShareTo, Table } from '@/components/cards';
import { Btn, Empty, Icon, Page, Spin, useBack, useOverlay } from '@/components/ui';
import { refresh } from '@/lib/data';
import { day } from '@/lib/format';
import { db } from '@/lib/supabase';
import type { Doc } from '@/lib/types';
import { docLink, removeDoc } from '@/app/actions/account';
export default function DocPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params), { open, close, toast } = useOverlay(), back = useBack('/vault'), [busy, setBusy] = useState(false), { data: d } = useSWR(['doc', id], async () => (await db.from('docs').select('*').eq('id', id).maybeSingle()).data as Doc | null);
  if (!d) return <Page title="Document" back="/vault">{d === null ? <Empty i="file-text" title="Document not found" text="It may have been deleted." /> : <Spin />}</Page>;
  return <Page title={d.name} sub={`${d.folder} · ${day(d.created_at)}${d.size ? ` · ${Math.max(1, Math.round(d.size / 1024))} KB` : ''}`} back="/vault">{d.rows ? <article className="paper"><header><b>{d.name}</b><span>{day(d.created_at)}</span></header><Table rows={d.rows} /><footer>Made by MARIANA when the order was confirmed</footer></article> : <div className="card empty"><Icon n="file-text" s={40} /><h3>{d.name}</h3><Btn busy={busy} onClick={async () => { setBusy(true); const r = await docLink(id); setBusy(false); if (!r.ok) return toast(r.error, 'bad'); window.open(r.data, '_blank', 'noopener'); }}>Open file</Btn></div>}
    <div className="acts"><Btn c="ghost" i="share-2" onClick={() => open('Share document', <ShareTo title="Share document" send={{ kind: 'doc', doc: id }} />)}>Share in a chat</Btn><Btn c="quiet" i="trash-2" onClick={() => open('Delete', <><h2>Delete {d.name}?</h2><p>People you shared it with will no longer be able to open it.</p><div className="two"><Btn c="ghost" onClick={close}>Keep it</Btn><Btn c="danger" onClick={async () => { const r = await removeDoc(id); if (!r.ok) return toast(r.error, 'bad'); await refresh('docs'); close(); toast('Document deleted', 'info'); back(); }}>Delete</Btn></div></>)}>Delete</Btn></div></Page>;
}
