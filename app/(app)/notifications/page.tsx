'use client';
import { useRouter } from 'next/navigation';
import { useApp } from '@/components/app';
import { Btn, Empty, Failed, Icon, Page, Spin } from '@/components/ui';
import { refresh, useNotes } from '@/lib/data';
import { when } from '@/lib/format';
import { readNotes } from '@/app/actions/account';
export default function Notes() {
  const { biz, T } = useApp(), { data, error, mutate } = useNotes(biz?.id ?? null), r = useRouter();
  return <Page title={T('Notifications')} back="/home" right={data?.some((n) => !n.read) && <Btn c="small ghost" onClick={async () => { await readNotes(); void refresh('notes'); }}>Mark all read</Btn>}>{!data ? error ? <Failed retry={() => mutate()} /> : <Spin /> : <div className="card list">{data.map((n) => <button key={n.id} type="button" className={`row ${n.read ? '' : 'new'}`} onClick={() => { void readNotes(n.id).then(() => refresh('notes')); r.push(n.href); }}><span className="lic"><Icon n={n.icon} /></span><span className="grow"><b>{n.text}</b><small>{when(n.visible_at)}</small></span>{!n.read && <i className="ndot"><span className="sr">Unread</span></i>}</button>)}{!data.length && <Empty i="bell" title="No notifications" text="You are up to date." />}</div>}</Page>;
}
