'use client';
import { Btn, Icon, useOverlay } from './ui';
import { when } from '@/lib/format';
import type { Activity } from '@/lib/types';
const I = { answer: 'message-circle', offer: 'tag', order: 'package', handoff: 'user' };
export function ActRow({ a }: { a: Activity }) {
  const { open } = useOverlay();
  return <button type="button" className="row" onClick={() => open('Twin activity', <><h2>{a.what}</h2><p>{when(a.created_at)}</p><div className="alog">{a.ask && <div><small>Customer</small><p>{a.ask}</p></div>}{a.reply && <div className="tw"><small>Twin</small><p>{a.reply}</p></div>}</div><p className="note"><Icon n="shield-check" s={18} /> Based on: {a.basis}</p>{a.conv_id && <Btn go={`/chat/${a.conv_id}`}>Open the chat</Btn>}</>)}><span className={`aic ${a.kind}`}><Icon n={I[a.kind]} s={18} /></span><span className="grow"><b>{a.what}</b><small>{when(a.created_at)}</small></span><Icon n="chevron-right" s={18} /></button>;
}
