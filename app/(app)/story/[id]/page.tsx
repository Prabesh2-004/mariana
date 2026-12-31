'use client';
import { use, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ReportForm, useMessageShop, firstVariant } from '@/components/cards';
import { StoryPic, useGroups } from '@/components/pulse';
import { Avatar, Btn, Empty, Icon, IconBtn, ProductPic, Spin, useBack, useOverlay } from '@/components/ui';
import { refresh } from '@/lib/data';
import { ago, npr } from '@/lib/format';
import { removeStory, sawStory } from '@/app/actions/social';
import { sendMessage, startDirect } from '@/app/actions/chat';
export default function Story({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params), { groups, loading } = useGroups(), r = useRouter(), back = useBack('/stories'), { open, toast } = useOverlay(), talk = useMessageShop();
  const [i, setI] = useState(0), [hold, setHold] = useState(false), order = useRef<string[]>([]);
  // The order is fixed when the viewer opens, so watching a story does not shuffle the rest.
  if (!order.current.length && groups.length) order.current = groups.map((g) => g.key);
  const g = groups.find((x) => x.key === id), s = g?.slides[Math.min(i, g.slides.length - 1)];
  useEffect(() => { if (s && !g!.mine) void sawStory(s.id).catch(() => {}); }, [s?.id]); // eslint-disable-line
  const leave = () => { void refresh('seen'); back(); };
  const move = (n: number) => { if (!g) return; if (g.slides[i + n]) return setI(i + n); const k = order.current.indexOf(id) + n, t = order.current[k]; if (t) { void refresh('seen'); r.replace(`/story/${t}`); } else if (n > 0) leave(); };
  useEffect(() => { const k = (e: KeyboardEvent) => { if ((e.target as HTMLElement).tagName === 'INPUT' || document.querySelector('.sheet')) return; if (e.key === 'ArrowRight') move(1); else if (e.key === 'ArrowLeft') move(-1); else if (e.key === 'Escape') leave(); }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); });
  if (!g || !s) return <main className="viewer">{loading ? <Spin /> : <Empty i="circle-play" title="This story is gone" text="Stories disappear after 24 hours."><Btn go="/stories">Back to Stories</Btn></Empty>}</main>;
  const p = s.products && !s.products.archived ? s.products : null, first = g.name.split(' ')[0];
  return <main className="viewer"><article className={`frame ${hold ? 'paused' : ''}`} key={s.id}><StoryPic s={s} />
    <div className="bars">{g.slides.map((x, k) => <i key={x.id} className={k < i ? 'full' : k === i ? 'now' : ''}><b onAnimationEnd={() => move(1)} /></i>)}</div>
    <header><Avatar name={g.name} url={g.pic} color={g.color} c="sm" /><span className="grow"><h1>{g.name}</h1><small>{ago(s.created_at)}</small></span><IconBtn i={hold ? 'play' : 'pause'} label={hold ? 'Play' : 'Pause'} onClick={() => setHold(!hold)} />
      {g.mine ? <IconBtn i="trash-2" label="Delete this story" onClick={async () => { const x = await removeStory(s.id); toast(x.ok ? 'Story deleted' : x.error, x.ok ? 'ok' : 'bad'); if (g.slides.length === 1) back(); setI(0); void refresh('stories'); }} /> : <IconBtn i="flag" label="Report this story" onClick={() => { setHold(true); open('Report', <ReportForm type="story" id={s.id} name="this story" />); }} />}<IconBtn i="x" label="Close story" onClick={leave} /></header>
    <button type="button" className="tap l" aria-label="Previous" onClick={() => move(-1)} /><button type="button" className="tap r" aria-label="Next" onClick={() => move(1)} />
    <div className="scontent"><p>{s.text}</p>{p && <Link className="ptag" href={`/product/${p.id}`}><span className="thumb"><ProductPic p={p} /></span><span className="grow"><b>{p.name}</b><small>{npr(p.price)}</small></span><Icon n="chevron-right" /></Link>}
      {g.mine ? null : g.biz ? <Btn c="light" i="message-circle" onClick={() => talk(g.biz!, p?.id, p ? firstVariant(p) : undefined)}>{p ? 'Inquire Now' : 'Message the shop'}</Btn>
        : <form className="sreply" onSubmit={async (e) => { e.preventDefault(); const t = String(new FormData(e.currentTarget).get('t')).trim(); if (!t) return; const c = await startDirect(g.user); if (!c.ok) return toast(c.error, 'bad'); const m = await sendMessage(c.data, { kind: 'text', text: t }); if (!m.ok) return toast(m.error, 'bad'); r.push(`/chat/${c.data}`); }}><input name="t" autoComplete="off" placeholder={`Reply to ${first}`} aria-label={`Reply to ${first}`} onFocus={() => setHold(true)} /><button className="iconbtn fill" aria-label="Send reply"><Icon n="send" /></button></form>}</div></article></main>;
}
