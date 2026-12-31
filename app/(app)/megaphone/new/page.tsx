'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import useSWR from 'swr';
import { useApp } from '@/components/app';
import { NoBiz } from '@/components/shop';
import { Btn, Field, Form, Icon, Page, ProductPic, Select, useOverlay } from '@/components/ui';
import { refresh, useProducts } from '@/lib/data';
import { plural, when as fmt } from '@/lib/format';
import { announce, audienceSizes } from '@/app/actions/business';
export default function NewAnn() {
  const { biz } = useApp(), { toast } = useOverlay(), r = useRouter(), ps = useProducts(biz?.id).data ?? [], [d, setD] = useState({ title: '', body: '', audience: 'followers', pid: '', when: 'now', at: '' }), [preview, setPreview] = useState(false);
  const { data: n } = useSWR(biz ? ['aud', biz.id] : null, async () => { const x = await audienceSizes(biz!.id); return x.ok ? x.data : null; });
  if (!biz) return <Page title="New announcement" back="/megaphone"><NoBiz /></Page>;
  const p = ps.find((x) => x.id === d.pid), who = d.audience === 'repeat' ? 'Repeat customers' : 'All followers', count = n ? (d.audience === 'repeat' ? n.repeat : n.followers) : 0, up = (e: { target: { name: string; value: string } }) => setD({ ...d, [e.target.name]: e.target.value });
  if (preview) return <Page title="Check before you publish" sub="This is what they will see." back="/megaphone"><div className="anns"><article className="ann">{p ? <span className="annpic"><ProductPic p={p} /></span> : <span className="annpic plain"><Icon n="megaphone" s={34} /></span>}<div><p className="annmeta"><b>{biz.name}</b></p><h2>{d.title}</h2><p style={{ whiteSpace: 'pre-line' }}>{d.body}</p></div></article></div>
    <dl className="sumlist"><div><dt>Audience</dt><dd>{who}, {plural(count, 'person', 'people')}</dd></div><div><dt>When</dt><dd>{d.when === 'now' ? 'Right away' : fmt(d.at)}</dd></div></dl><Form save={d.when === 'now' ? 'Publish' : 'Schedule'} cancel={() => setPreview(false)} onSave={async () => { const x = await announce(biz.id, { title: d.title, body: d.body, audience: d.audience, pid: d.pid || undefined, at: d.when === 'later' ? new Date(d.at).toISOString() : undefined }); if (!x.ok) return x.error; await refresh('anns'); toast(d.when === 'now' ? 'Published' : 'Scheduled'); r.replace('/megaphone'); }}><span /></Form></Page>;
  return <Page title="New announcement" sub="Write it once. Each person gets it on their own." back="/megaphone"><Form c="card" save="Preview" onSave={async () => { if (d.title.trim().length < 3) return 'Write a title.'; if (d.body.trim().length < 10) return 'Write at least a short sentence.'; if (d.when === 'later' && !(new Date(d.at) > new Date())) return 'Choose a time in the future.'; setPreview(true); }}>
    <Field label="Title" name="title" maxLength={60} value={d.title} onChange={up} placeholder="Winter sale starts Sunday" /><div className="field"><label htmlFor="abody">Message</label><textarea id="abody" name="body" rows={5} maxLength={400} value={d.body} onChange={up} placeholder="Tell customers what is new and what to do next." /><small>Up to 400 characters.</small></div>
    <fieldset className="radios"><legend>Who should get it?</legend>{([['followers', 'All followers', n?.followers], ['repeat', 'Repeat customers', n?.repeat]] as const).map(([v, l, c]) => <label className="row" key={v}><input type="radio" name="audience" value={v} checked={d.audience === v} onChange={up} /><span className="grow"><b>{l}</b><small>{c === undefined ? '' : plural(c, 'person', 'people')}</small></span></label>)}</fieldset>
    <Select label="Attach a product (optional)" name="pid" value={d.pid} onChange={up} options={[['', 'No product'], ...ps.map((x) => [x.id, x.name] as [string, string])]} /><fieldset className="radios inline"><legend>When?</legend>{[['now', 'Right away'], ['later', 'Schedule']].map(([v, l]) => <label className="row" key={v}><input type="radio" name="when" value={v} checked={d.when === v} onChange={up} /><span>{l}</span></label>)}</fieldset>{d.when === 'later' && <Field label="Date and time" name="at" type="datetime-local" value={d.at} onChange={up} />}</Form></Page>;
}
