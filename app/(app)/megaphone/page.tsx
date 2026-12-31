'use client';
import { useState } from 'react';
import { useApp } from '@/components/app';
import { useMessageShop } from '@/components/cards';
import { Badge, Btn, Chips, Empty, Failed, Icon, Page, ProductPic, Spin, useOverlay } from '@/components/ui';
import { refresh, useAnns } from '@/lib/data';
import { when } from '@/lib/format';
import { announcementNow, removeAnnouncement } from '@/app/actions/business';
export default function Mega() {
  const { biz, T, me } = useApp(), { data, error, mutate } = useAnns(biz?.id ?? null), [f, setF] = useState('All'), { toast } = useOverlay(), talk = useMessageShop(), later = (d: string) => +new Date(d) > Date.now();
  const l = (data ?? []).filter((a) => (biz ? f === 'All' || (f === 'Scheduled') === later(a.publish_at) : a.businesses.owner_id !== me.id)), run = async (p: Promise<{ ok: boolean; error?: string }>, msg: string) => { const r = await p; toast(r.ok ? msg : r.error!, r.ok ? 'ok' : 'bad'); void refresh('anns'); };
  return <Page title={T('Megaphone')} sub={biz ? 'One message to many customers, without a noisy group chat.' : 'Announcements from shops you follow.'} right={biz && <Btn i="plus" go="/megaphone/new">New announcement</Btn>}>{biz && <Chips items={['All', 'Published', 'Scheduled']} on={f} set={setF} />}
    {!data ? error ? <Failed retry={() => mutate()} /> : <Spin /> : <div className="anns">{l.map((a) => <article className="ann" key={a.id}>{a.products ? <span className="annpic"><ProductPic p={a.products} /></span> : <span className="annpic plain"><Icon n="megaphone" s={34} /></span>}<div><p className="annmeta">{biz ? <Badge k={later(a.publish_at) ? 'warn' : 'ok'}>{later(a.publish_at) ? 'Scheduled' : 'Published'}</Badge> : <b>{a.businesses.name}</b>}<small>{when(a.publish_at)}</small></p><h2>{a.title}</h2><p style={{ whiteSpace: 'pre-line' }}>{a.body}</p>{biz && <p className="annaud"><Icon n="users" s={17} /> {a.audience === 'repeat' ? 'Repeat customers' : 'All followers'}</p>}
      <div className="acts">{a.products && !a.products.archived && <Btn c="small ghost" go={`/product/${a.products.id}`}>View product</Btn>}{biz ? <>{later(a.publish_at) && <Btn c="small" onClick={() => run(announcementNow(biz.id, a.id), 'Published')}>Publish now</Btn>}<Btn c="small quiet" onClick={() => run(removeAnnouncement(biz.id, a.id), 'Announcement deleted')}>Delete</Btn></> : !a.products && <Btn c="small ghost" onClick={() => talk(a.businesses.id)}>Message the shop</Btn>}</div></div></article>)}{!l.length && <Empty i="megaphone" title="No announcements" text={biz ? 'Create one to tell your customers what is new.' : 'Follow a shop to see its announcements here.'}>{!biz && <Btn c="small" go="/shop">See shops</Btn>}</Empty>}</div>}</Page>;
}
