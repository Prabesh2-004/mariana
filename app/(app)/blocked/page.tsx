'use client';
import useSWR from 'swr';
import { Avatar, Btn, Empty, Page, Row, Spin, useOverlay } from '@/components/ui';
import { refresh } from '@/lib/data';
import { block, blockedPeople } from '@/app/actions/social';
export default function Blocked() {
  const { toast } = useOverlay(), { data } = useSWR(['blocked'], async () => { const r = await blockedPeople(); return r.ok ? r.data : []; });
  return <Page title="Blocked people" sub="They cannot message you or see your profile." back="/settings">{!data ? <Spin /> : <div className="card list">{data.map((p) => <Row key={p.id} pic={<Avatar name={p.name} url={p.avatar_url} />} title={p.name} sub={`@${p.handle}`} end={<Btn c="small ghost" onClick={async () => { const r = await block(p.id, false); toast(r.ok ? `${p.name} is unblocked` : r.error, r.ok ? 'ok' : 'bad'); void refresh('blocked', 'chats', 'bizs', 'stories'); }}>Unblock</Btn>} />)}{!data.length && <Empty i="ban" title="Nobody is blocked" text="You can block someone from their profile or chat." />}</div>}</Page>;
}
