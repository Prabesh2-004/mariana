'use client';
import { use, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSWRConfig } from 'swr';
import { useApp } from '@/components/app';
import { ChatList } from '@/components/chatlist';
import { firstVariant, OrderById, ProductRows, SafetyRows, ReportForm, Table } from '@/components/cards';
import { Avatar, Badge, Btn, Empty, Failed, Field, Form, Icon, IconBtn, ProductPic, Row, Select, Spin, Twin, sized, useBack, useOverlay } from '@/components/ui';
import { refresh, useActivity, useConv, useDocs, useMessages, useProduct, useProducts, type ConvRow } from '@/lib/data';
import { clock, day, npr, online, seen } from '@/lib/format';
import { db } from '@/lib/supabase';
import useSWR from 'swr';
import type { Message, Profile } from '@/lib/types';
import { answerDraft, chatPref, offerOrder, openFile, sendMessage, takeOver } from '@/app/actions/chat';
import { uploadPhoto } from '@/lib/upload';
import { quiet } from '@/lib/quiet';

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params), { data: c, error, mutate } = useConv(id);
  if (!c) return <main id="main"><div className="page">{error ? <Failed retry={() => mutate()} /> : c === null ? <Empty i="message-circle" title="Chat not found" text="It may have been removed."><Btn go="/home">Back to Chats</Btn></Empty> : <Spin />}</div></main>;
  return <Chat c={c} key={id} />;
}
type Out = Parameters<typeof sendMessage>[1];
function Chat({ c }: { c: ConvRow }) {
  const { me, biz, use: useBiz, bizs } = useApp(), { open, close, toast } = useOverlay(), back = useBack('/home'), { mutate } = useSWRConfig();
  const shop = c.kind === 'shop' ? c.businesses! : null, owner = shop?.owner_id === me.id, otherId = c.kind === 'direct' ? (c.user_a === me.id ? c.user_b : c.user_a) : owner ? c.customer_id : null;
  const { data: person } = useSWR(otherId ? ['person', otherId] : null, async () => (await db.from('profiles').select('*').eq('id', otherId!).maybeSingle()).data as Profile | null);
  const [n, setN] = useState(60), { data: msgs } = useMessages(c.id, n), [queue, setQueue] = useState<(Message & { out: Out })[]>([]), [text, setText] = useState(''), log = useRef<HTMLDivElement>(null), box = useRef<HTMLInputElement>(null), stick = useRef(true);
  const act = useActivity(owner ? shop!.id : null).data, prod = useProduct(c.product_id).data;
  const name = owner || !shop ? person?.name ?? 'MARIANA member' : shop.name, first = name.split(' ')[0], twinOn = !!shop?.twin_on && !c.twin_paused, muted = !!c.conv_prefs[0]?.muted;
  const otherRead = c.conv_reads.find((r) => r.user_id !== me.id)?.last_read_at, all = [...(msgs ?? []), ...queue.filter((x) => !msgs?.some((m) => m.id === x.id))], lastId = all.at(-1)?.id;

  // Opening a customer's chat puts you behind the counter, opening any other chat makes you yourself again.
  useEffect(() => { if (owner && biz?.id !== shop!.id && bizs.some((b) => b.id === shop!.id)) useBiz(shop!.id); else if (!owner && biz) useBiz(null); }, [owner]); // eslint-disable-line
  const newest = msgs?.at(-1)?.id;
  useEffect(() => { const see = () => { if (!document.hidden && newest) void quiet('read', c.id).then(() => refresh('chats', 'notes')).catch(() => {}); }; see(); document.addEventListener('visibilitychange', see); return () => document.removeEventListener('visibilitychange', see); }, [c.id, newest]);
  useLayoutEffect(() => { const e = log.current; if (e && stick.current) e.scrollTop = e.scrollHeight; }, [lastId, c.twin_for, c.twin_drafts, msgs?.length]);

  // Photos and order cards grow after they load, so keep the newest message in view.
  useEffect(() => { const e = log.current; if (!e) return; const r = new ResizeObserver(() => { if (stick.current) e.scrollTop = e.scrollHeight; }); r.observe(e); e.querySelectorAll('.bub').forEach((b) => r.observe(b)); return () => r.disconnect(); }, [lastId, msgs?.length]);

  const send = useCallback(async (out: Out, again?: string) => {
    const id = again ?? crypto.randomUUID(), tmp = { id, conv_id: c.id, sender_id: me.id, from_shop: owner, twin: false, kind: out.kind, text: out.text ?? '', data: { pid: out.pid, variant: out.variant, url: out.url, path: out.path, secs: out.secs, name: 'Document' }, created_at: new Date().toISOString(), pending: true, out } as Message & { out: Out };
    stick.current = true; setQueue((q) => [...q.filter((x) => x.id !== id), tmp]);
    const r = await sendMessage(c.id, out).catch(() => ({ ok: false as const, error: 'You seem to be offline. Tap the message to try again.' }));
    if (!r.ok) { toast(r.error, 'bad'); setQueue((q) => q.map((x) => (x.id === id ? { ...x, pending: false, failed: true } : x))); return; }
    await mutate((k) => Array.isArray(k) && k[0] === 'msgs' && k[1] === c.id, (l?: Message[]) => l && (l.some((x) => x.id === r.data.id) ? l : [...l, r.data as Message]), { revalidate: (l) => !l });
    setQueue((q) => q.filter((x) => x.id !== id)); void refresh('chats', 'conv');
  }, [c.id, me.id, owner, mutate, toast]);

  const chips = shop ? owner ? ['Thank you for writing. How can I help?', 'I am checking that for you now.', 'When do you need these by?']
    : c.neg?.status === 'offered' ? [`Yes, ${npr(c.neg.offer)} each works for me.`, 'Can you do a better price?', 'No thanks, not now.'] : prod ? ['Can you give me a discount if I buy 10 pieces?', 'Which sizes do you have?', 'Do you deliver?', '१० वटा किन्दा छुट पाइन्छ?'] : ['What are your opening hours?', 'Where is the shop?', 'Do you deliver?'] : [];
  let d = '';
  return <main id="main" className="split"><div className="panes atchat"><ChatList active={c.id} /><section className="chat" aria-label={`Chat with ${name}`}>
    <header className="chead"><IconBtn i="arrow-left" label="Back" c="backbtn" onClick={back} /><Link className="cwho" href={shop && !owner ? `/shop/${shop.id}` : person ? `/u/${person.handle}` : '#'}><Avatar name={name} url={shop && !owner ? shop.logo_url : person?.avatar_url} color={shop && !owner ? shop.color : null}>{(!shop || owner) && online(person?.last_seen_at) && <i className="on" />}</Avatar><span><h2>{name}</h2><small>{shop && !owner ? shop.category : seen(person?.last_seen_at) || (person ? `@${person.handle}` : '')}</small></span></Link>
      <IconBtn i="phone" label="Call" onClick={() => open('Call preview', <div className="callview"><Avatar name={name} url={shop && !owner ? shop.logo_url : person?.avatar_url} color={shop?.color} c="xl" /><h2>{name}</h2><p>Voice and video calls are planned. They do not work yet.</p><Btn c="ghost" onClick={close}>Close</Btn></div>)} />
      <IconBtn i="ellipsis-vertical" label="Chat options" onClick={() => open('Chat options', <><h2>Chat options</h2><div className="picklist"><Row i="mail" title="Mark as unread" end={null} onClick={async () => { await chatPref(c.id, 'force_unread', true); void refresh('chats'); back(); }} /><Row i="bell" title={muted ? 'Unmute this chat' : 'Mute this chat'} end={null} onClick={async () => { const r = await chatPref(c.id, 'muted', !muted); close(); toast(r.ok ? (muted ? 'Chat unmuted' : 'Chat muted') : r.error, r.ok ? 'ok' : 'bad'); void refresh('chats', 'conv'); }} />{shop && !owner && <Row i="store" title="Open the shop" go={`/shop/${shop.id}`} />}<SafetyRows user={otherId ?? undefined} biz={shop && !owner ? shop.id : undefined} name={first} /></div></>)} /></header>
    {shop && owner && <div className={`strip ${twinOn ? 'on' : ''}`}><Twin s={26} on={twinOn} /><span className="grow">{!shop.twin_on ? 'Your Twin is off. You are answering.' : c.twin_paused ? 'You took over this chat.' : shop.twin_auto ? 'Your Twin is answering this customer.' : 'Your Twin drafts replies for you to approve.'}</span>{shop.twin_on ? <Btn c="small ghost" onClick={async () => { const r = await takeOver(c.id, !c.twin_paused); toast(r.ok ? (c.twin_paused ? 'Your Twin is answering again' : 'You are answering this chat now') : r.error, r.ok ? 'ok' : 'bad'); void refresh('conv'); }}>{c.twin_paused ? 'Resume Twin' : 'Take over'}</Btn> : <Btn c="small ghost" go="/twin">Twin settings</Btn>}</div>}
    <div className="log" ref={log} role="log" aria-live="polite" onScroll={(e) => { const t = e.currentTarget; stick.current = t.scrollHeight - t.scrollTop - t.clientHeight < 80; }}>
      {msgs && msgs.length >= n && <button type="button" className="sysmsg" onClick={() => { stick.current = false; setN(n + 100); }}>Show older messages</button>}
      {!msgs ? <Spin /> : !all.length && <Empty i="message-circle" title={`Say hello to ${first}`} text="This is the start of your chat." />}
      {all.map((m) => { const x = day(m.created_at), show = x !== d; d = x; const q = m as Message & { out?: Out }; return <div key={m.id} style={{ display: 'contents' }}>{show && <p className="day">{x}</p>}<Bubble m={m} mine={shop ? m.from_shop === owner : m.sender_id === me.id} owner={owner} read={!!otherRead && otherRead >= m.created_at} basis={owner ? act?.find((a) => a.message_id === m.id) : undefined} retry={m.failed && q.out ? () => send(q.out!, m.id) : undefined} /></div>; })}
      {c.twin_for && twinOn && <div className={`msg ${owner ? 'mine' : 'theirs'}`}><div className="bub typing" role="status" aria-label={owner ? 'The Twin is writing' : `${name} is typing`}><i /><i /><i /></div></div>}</div>
    {owner && c.twin_drafts && <Draft c={c} edit={(t) => { setText(t); box.current?.focus(); }} />}
    {chips.length > 0 && !text && !(owner && c.twin_drafts) && <div className="suggest" role="group" aria-label="Quick replies">{chips.map((s) => <button key={s} type="button" className="chip" onClick={() => { setText(s); box.current?.focus(); }}>{s}</button>)}</div>}
    <Composer text={text} setText={setText} box={box} send={send} c={c} owner={owner} />
  </section></div></main>;
}
function Bubble({ m, mine, owner, read, basis, retry }: { m: Message; mine: boolean; owner: boolean; read: boolean; basis?: { kind: string; basis: string }; retry?: () => void }) {
  const { open, toast } = useOverlay();
  if (m.kind === 'sys') return <p className="sysmsg">{m.text}</p>;
  const file = async () => { const r = await openFile(m.id); if (!r.ok) return toast(r.error, 'bad'); if ('rows' in r.data && r.data.rows) open(r.data.name ?? 'Document', <><h2>{r.data.name}</h2><Table rows={r.data.rows} /></>); else window.open(r.data.url, '_blank', 'noopener'); };
  return <div className={`msg ${mine ? 'mine' : 'theirs'} ${owner && m.twin ? 'twin' : ''} k-${m.kind} ${m.failed ? 'failed' : ''}`} onContextMenu={!mine && m.sender_id ? (e) => { e.preventDefault(); open('Report message', <ReportForm type="message" id={m.id} name="this message" />); } : undefined}>{owner && m.twin && <span className="tag"><Twin s={16} /> Mariana Twin</span>}
    <div className="bub">{m.kind === 'product' ? <Shared pid={m.data.pid} variant={m.data.variant} /> : m.kind === 'order' ? <OrderById id={m.data.oid} /> : m.kind === 'image' ? <button type="button" className="photo" aria-label="Open photo" onClick={() => open('Photo', <><h2>Photo</h2><img src={sized(m.data.url, 1400)} alt="Shared" style={{ width: '100%', borderRadius: 18 }} /></>)}><img className="art" src={sized(m.data.url, 600)} alt="Shared" /></button>
      : m.kind === 'voice' ? <Voice m={m} /> : m.kind === 'doc' ? <button type="button" className="docmsg" onClick={file}><Icon n="file-text" s={24} /><span><b>{m.data.name}</b><small>Tap to open</small></span></button> : m.kind === 'place' ? <a className="docmsg" target="_blank" rel="noopener noreferrer" href={`https://www.openstreetmap.org/search?query=${encodeURIComponent(m.text)}`}><Icon n="map-pin" s={24} /><span><b>{m.text}</b><small>Open in a map</small></span></a> : <p style={{ whiteSpace: 'pre-wrap' }}>{m.text}</p>}
      <span className="meta"><time dateTime={m.created_at}>{clock(m.created_at)}</time>{mine && !m.failed && <i className={read ? 'rd' : ''} title={m.pending ? 'Sending' : read ? 'Read' : 'Sent'}><Icon n={m.pending ? 'clock' : read ? 'check-check' : 'check'} s={15} /><span className="sr">{m.pending ? 'Sending' : read ? 'Read' : 'Sent'}</span></i>}</span></div>
    {retry && <button type="button" className="failtxt" onClick={retry}>Not sent. Tap to try again</button>}
    {owner && basis?.kind === 'offer' && <span className="rule"><Icon n="shield-check" s={15} /> {basis.basis}</span>}{owner && basis?.kind === 'handoff' && <span className="rule"><Icon n="user" s={15} /> Waiting for your answer</span>}</div>;
}
function Shared({ pid, variant }: { pid: string; variant?: string }) {
  const { data: p } = useProduct(pid);
  if (!p) return <p>{p === null ? 'This product was removed.' : 'Product'}</p>;
  return <Link className="shared" href={`/product/${p.id}`}><ProductPic p={p} color={p.colors.find((x) => variant?.includes(x.n))?.hex} /><span><b>{p.name}</b><span>{npr(p.price)}</span>{variant && <small>{variant}</small>}<em>{p.archived ? 'No longer for sale' : 'View in shop'}</em></span></Link>;
}
function Voice({ m }: { m: Message }) {
  const { toast } = useOverlay(), a = useRef<HTMLAudioElement>(null), [on, setOn] = useState(false), s = Number(m.data.secs) || 1;
  const play = async () => { const e = a.current!; if (on) return e.pause(); if (!e.src) { const r = await openFile(m.id); if (!r.ok || !r.data.url) return toast(r.ok ? 'Could not play this' : r.error, 'bad'); e.src = r.data.url; } e.play().catch(() => toast('This browser could not play the recording', 'bad')); };
  return <button type="button" className={`voice ${on ? 'playing' : ''}`} aria-label={on ? 'Pause voice message' : 'Play voice message'} onClick={play} disabled={m.pending}><Icon n={on ? 'pause' : 'play'} s={18} /><span className="wave">{[5, 9, 14, 8, 18, 12, 20, 10, 6, 15, 19, 11, 7, 13, 17, 9, 5, 12, 8, 4].map((h, i) => <i key={i} style={{ height: h }} />)}</span><small>{Math.floor(s / 60)}:{String(s % 60).padStart(2, '0')}</small><audio ref={a} onPlay={() => setOn(true)} onPause={() => setOn(false)} onEnded={() => setOn(false)} /></button>;
}
function Draft({ c, edit }: { c: ConvRow; edit: (t: string) => void }) {
  const { toast } = useOverlay(), [busy, setBusy] = useState(false), d = c.twin_drafts!;
  const go = async (send: boolean) => { setBusy(true); const r = await answerDraft(c.id, send); setBusy(false); if (!r.ok) toast(r.error, 'bad'); else if (send) toast('Reply sent'); await refresh('conv', 'msgs'); return r.ok; };
  return <div className="draft"><p className="tag"><Twin s={18} /> Twin draft, waiting for you</p><p>{d.reply}</p>{!!d.plan.order && <small>Sending this also prepares the order summary.</small>}<div className="acts"><Btn c="small" i="send" busy={busy} onClick={() => void go(true)}>Send reply</Btn><Btn c="small ghost" onClick={async () => { if (await go(false)) edit(d.reply); }}>Edit</Btn><Btn c="small quiet" onClick={() => void go(false)}>Discard</Btn></div></div>;
}

function Composer({ text, setText, box, send, c, owner }: { text: string; setText: (t: string) => void; box: React.RefObject<HTMLInputElement | null>; send: (o: Out) => Promise<void>; c: ConvRow; owner: boolean }) {
  const { open, close, toast } = useOverlay(), { me, biz } = useApp();
  const voice = () => open('Voice messages', <div className="callview"><Badge>Planned</Badge><h2>Voice messages</h2><p>Recording and sending your voice is planned. It does not work yet.</p><Btn c="ghost" onClick={close}>Close</Btn></div>);
  const photo = async (f?: File) => { if (!f) return; close(); toast('Sending your photo…', 'info'); try { await send({ kind: 'image', url: await uploadPhoto(f) }); } catch (e) { toast((e as Error).message, 'bad'); } };
  const share = () => open('Share', <><h2>Share in this chat</h2><div className="attach"><div className="tile upl"><Icon n="image" s={26} /><b>Photo</b><input type="file" accept="image/*" aria-label="Choose a photo" onChange={(e) => void photo(e.target.files?.[0])} /></div>
    {(c.kind === 'shop' || biz) && <button type="button" className="tile" onClick={() => open('Products', <PickProduct biz={c.business_id ?? biz!.id} pick={(p) => { close(); void send({ kind: 'product', pid: p.id, variant: firstVariant(p) }); }} />)}><Icon n="shopping-bag" s={26} /><b>Product</b></button>}
    <button type="button" className="tile" onClick={() => open('Vault documents', <PickDoc pick={(id) => { close(); void send({ kind: 'doc', doc: id }); }} />)}><Icon n="file-text" s={26} /><b>Document</b></button>
    {(owner ? c.businesses?.shops[0]?.address : me.city) && <button type="button" className="tile" onClick={() => { close(); void send({ kind: 'place', text: owner ? c.businesses!.shops[0].address : me.city }); }}><Icon n="map-pin" s={26} /><b>{owner ? 'Shop address' : 'My city'}</b></button>}
    {owner && <button type="button" className="tile" onClick={() => open('New order', <NewOrder c={c} />)}><Icon n="package" s={26} /><b>New order</b></button>}</div></>);
  return <form className="composer" onSubmit={(e) => { e.preventDefault(); const t = text.trim(); if (!t) return; setText(''); void send({ kind: 'text', text: t }); }}><IconBtn i="paperclip" label="Share something" onClick={share} /><input ref={box} value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} autoComplete="off" enterKeyHint="send" placeholder="Write a message" aria-label="Write a message" />
    {text.trim() ? <button className="iconbtn fill send" aria-label="Send"><Icon n="send" /></button> : <IconBtn i="mic" label="Voice messages, planned" c="micb" onClick={voice} />}</form>;
}
function PickProduct({ biz, pick }: { biz: string; pick: Parameters<typeof ProductRows>[0]['pick'] }) { const { data } = useProducts(biz); return <><h2>Share a product</h2>{data ? <ProductRows items={data} pick={pick} /> : <Spin />}</>; }
function PickDoc({ pick }: { pick: (id: string) => void }) { const { biz } = useApp(), { data } = useDocs(biz?.id ?? null); return <><h2>Share from Vault</h2><div className="picklist">{data?.map((d) => <Row key={d.id} i="file-text" title={d.name} sub={d.folder} end={null} onClick={() => pick(d.id)} />)}{data && !data.length && <Empty i="folder-lock" title="Your Vault is empty" text="Add a file in Vault first." />}</div></>; }
function NewOrder({ c }: { c: ConvRow }) {
  const { close, toast } = useOverlay(), { data } = useProducts(c.business_id), ps = (data ?? []).filter((p) => p.stock > 0), [pid, setPid] = useState(''), p = ps.find((x) => x.id === (pid || c.product_id)) ?? ps[0];
  if (!data) return <Spin />;
  if (!p) return <><h2>New order</h2><Empty i="shopping-bag" title="Nothing in stock" text="Add a product or update its stock first." /></>;
  return <><h2>New order</h2><p>The customer gets a summary and can accept or decline it.</p><Form save="Send order" cancel={close} onSave={async (d) => { const r = await offerOrder(c.id, p.id, d.qty, d.unit); if (!r.ok) return r.error; close(); toast('Order sent'); void refresh('msgs', 'orders'); }}>
    <Select label="Product" name="pid" value={p.id} onChange={(e) => setPid(e.target.value)} options={ps.map((x) => [x.id, x.name])} /><div className="pair"><Field label="Pieces" name="qty" inputMode="numeric" defaultValue="1" hint={`${p.stock} in stock`} /><Field key={p.id} label="Price each (NPR)" name="unit" inputMode="numeric" defaultValue={p.price} hint={p.product_rules ? `Lowest ${npr(p.product_rules.floor)}` : ''} /></div></Form></>;
}
