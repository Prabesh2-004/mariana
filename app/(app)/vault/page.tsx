'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useApp } from '@/components/app';
import { Btn, Chips, Empty, Failed, Field, Form, Icon, Page, Search, Spin, useOverlay } from '@/components/ui';
import { refresh, useDocs } from '@/lib/data';
import { day } from '@/lib/format';
import { db } from '@/lib/supabase';
import { docTicket, saveDoc, starDoc } from '@/app/actions/account';
export default function Vault() {
  const { biz, T } = useApp(), { open, toast } = useOverlay(), { data, error, mutate } = useDocs(biz?.id ?? null), [q, setQ] = useState(''), [f, setF] = useState('All'), s = q.trim().toLowerCase(), l = (data ?? []).filter((d) => (f === 'All' || (f === 'Saved' ? d.saved : d.folder === f)) && (!s || (d.name + d.folder).toLowerCase().includes(s)));
  return <Page title={T('Vault')} sub={biz ? 'Papers for your shop.' : 'Your own papers and receipts.'} right={<Btn i="upload" onClick={() => open('Add a file', <Upload biz={biz?.id} />)}>Add a file</Btn>}><div className="filters"><Search value={q} set={setQ} label="Search documents" /><Chips items={['All', 'Saved', ...new Set((data ?? []).map((d) => d.folder))]} on={f} set={setF} /></div>
    {!data ? error ? <Failed retry={() => mutate()} /> : <Spin /> : <div className="card list docs">{l.map((d) => <div className="row" key={d.id}><Link className="docopen" href={`/doc/${d.id}`}><span className={`dic ${d.rows ? 'receipt' : ''}`}><Icon n={d.rows ? 'receipt' : d.mime?.startsWith('image/') ? 'file-image' : 'file-text'} s={22} /></span><span className="grow"><b>{d.name}</b><small>{d.folder} · {day(d.created_at)}</small></span></Link><button type="button" className="iconbtn star" aria-pressed={d.saved} aria-label={d.saved ? 'Remove from saved' : 'Save'} onClick={async () => { const r = await starDoc(d.id, !d.saved); if (!r.ok) toast(r.error, 'bad'); void refresh('docs'); }}><Icon n="star" /></button></div>)}{!l.length && <Empty i="folder-lock" title="No documents here" text="Receipts for confirmed orders are saved here for you." />}</div>}
    <p className="note"><Icon n="lock" s={18} /> Only you can open these files, unless you share one in a chat.</p></Page>;
}
function Upload({ biz }: { biz?: string }) {
  const { close, toast } = useOverlay(), [file, setFile] = useState<File | null>(null);
  return <><h2>Add a file</h2><Form save="Save to Vault" cancel={close} onSave={async (d) => { if (!file) return 'Choose a file first.'; if (file.size > 10485760) return 'That file is too large. The limit is 10 MB.'; const t = await docTicket(file.type); if (!t.ok) return t.error; const up = await db.storage.from('vault').uploadToSignedUrl(t.data.path, t.data.token, file, { contentType: file.type }); if (up.error) return 'The upload did not work. Please try again.'; const r = await saveDoc({ path: t.data.path, name: d.name || file.name.slice(0, 80), folder: d.folder || 'Other', bizId: biz }); if (!r.ok) return r.error; await refresh('docs'); close(); toast('Saved to Vault'); }}>
    <div className="upl photobox"><Icon n="upload" s={28} /><b>{file ? file.name : 'Choose a file'}</b><small>PDF, Word, Excel, text or photo, up to 10 MB</small><input type="file" aria-label="Choose a file" accept=".pdf,.docx,.xlsx,.txt,image/jpeg,image/png,image/webp" onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></div><Field label="Name" name="name" maxLength={80} key={file?.name} defaultValue={file?.name.replace(/\.\w+$/, '')} /><Field label="Folder" name="folder" maxLength={30} placeholder="Receipts" /></Form></>;
}
