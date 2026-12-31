'use client';
import { useEffect, useState } from 'react';
import { useApp } from '@/components/app';
import { ActRow } from '@/components/activity';
import { NoBiz } from '@/components/shop';
import { Avatar, Badge, Btn, Empty, Field, Form, Icon, IconBtn, Page, Select, Spin, Toggle, Twin, useOverlay } from '@/components/ui';
import { refresh, useActivity, useProducts, useTwin } from '@/lib/data';
import { npr } from '@/lib/format';
import type { Biz, Product } from '@/lib/types';
import { removeFaq, saveFaq, saveRules, saveTwin } from '@/app/actions/business';

export default function TwinPage() {
  const { biz } = useApp();
  // The Twin belongs to businesses. Personal accounts have no AI replies at all.
  return biz ? <Board b={biz} key={biz.id} /> : <Page title="Mariana Twin" sub="The Twin answers customers for a business. It never replies in your personal chats."><NoBiz /></Page>;
}
const LANGS = [['auto', 'Match the customer', 'Replies in the language they write in'], ['en', 'English', 'Always reply in English'], ['ne', 'नेपाली', 'Always reply in Nepali']];
function Board({ b }: { b: Biz }) {
  const { open, toast } = useOverlay(), { data: t } = useTwin(b.id), act = useActivity(b.id).data ?? [], products = useProducts(b.id).data;
  const save = async (d: Parameters<typeof saveTwin>[1], msg: string) => { const r = await saveTwin(b.id, d); await refresh('mybiz', 'biz', 'bizs', 'twin', 'conv'); toast(r.ok ? msg : r.error, r.ok ? 'ok' : 'bad'); };
  const flip = () => { if (b.twin_on) return save({ on: false }, 'Mariana Twin is off. You answer customers yourself'); open('Turn on the Twin', <TurnOn go={() => save({ on: true }, 'Mariana Twin is on')} />); };
  return <Page c="widepage"><section className={`twinhero ${b.twin_on ? 'on' : ''}`}><div className="thero"><Twin s={112} on={b.twin_on} /><div className="grow"><h1>Mariana Twin is {b.twin_on ? 'on' : 'off'}</h1><p>{b.twin_on ? 'It answers customers with your prices, your answers and your limits. You confirm every order.' : 'Customers will wait for your personal reply.'}</p><p className="for"><Avatar name={b.name} url={b.logo_url} color={b.color} c="sm" /> <span>Working for <b>{b.name}</b></span></p></div>
    <label className="bigswitch"><span className="sr">Turn the Twin on or off</span><input type="checkbox" role="switch" checked={b.twin_on} onChange={() => void flip()} /></label></div></section>
    {!t || !products ? <Spin /> : <div className="twingrid"><div>
      <section className="card"><h2>How it replies</h2><div className="modesel" role="group" aria-label="Reply mode">{([[false, 'pencil', 'Suggest replies', 'The Twin writes a draft. You send, edit or discard it.'], [true, 'send', 'Reply automatically', 'The Twin answers at once and tells you about orders.']] as const).map(([v, i, l, s]) => <button key={l} type="button" aria-pressed={b.twin_auto === v} onClick={() => b.twin_auto !== v && void save({ auto: v }, v ? 'The Twin replies automatically' : 'The Twin suggests replies for you to approve')}><Icon n={i} /><b>{l}</b><small>{s}</small></button>)}</div></section>
      <section className="card"><h2>Language</h2><div className="radios" role="radiogroup" aria-label="Reply language">{LANGS.map(([v, l, s]) => <label className="row" key={v}><input type="radio" name="tlang" checked={t.set.lang === v} onChange={() => void save({ lang: v }, `Reply language: ${l}`)} /><span className="grow"><b>{l}</b><small>{s}</small></span></label>)}</div></section>
      <section className="card"><header className="chd"><div className="grow"><h2>Business knowledge</h2><p>The Twin answers only from this list, your shop page and your products.</p></div><Btn c="small" i="plus" onClick={() => open('Add an answer', <Faq b={b} />)}>Add</Btn></header><div className="faqs">{t.faqs.map((f) => <div className="faq" key={f.id}><div className="grow"><b>{f.q}</b><p>{f.a}</p></div><IconBtn i="pencil" label={`Edit: ${f.q}`} onClick={() => open('Edit answer', <Faq b={b} f={f} />)} /><IconBtn i="trash-2" label={`Remove: ${f.q}`} onClick={async () => { const r = await removeFaq(b.id, f.id); toast(r.ok ? 'Answer removed' : r.error, r.ok ? 'info' : 'bad'); void refresh('twin'); }} /></div>)}{!t.faqs.length && <Empty i="book-open" title="No answers yet" text="Add delivery, payment and exchange answers. Without them, the Twin passes those questions to you." />}</div></section></div>
      <div><section className="card"><h2>Negotiation</h2><Toggle on={t.set.negotiate} set={(v) => void save({ negotiate: v }, v ? 'The Twin may make price offers' : 'Prices are fixed')} label="Allow price offers" sub="When off, the Twin says prices are fixed" />{products.length ? <Rules key={`${t.set.bulk_qty}-${t.set.discount}`} b={b} products={products} set={t.set} /> : <p className="note">Add a product first, then set its limits here.</p>}<p className="hint"><Icon n="shield-check" s={18} /> <span>Our server works out every price and checks it against your lowest price. The AI never sees that number.</span></p></section>
      <section className="card"><header className="chd"><div className="grow"><h2>Recent activity</h2></div><Btn c="small quiet" go="/activity">See all</Btn></header><div>{act.slice(0, 4).map((a) => <ActRow key={a.id} a={a} />)}{!act.length && <p className="hint">Nothing yet. Every reply is listed here with the reason behind it.</p>}</div></section>
      <section className="card voicecard"><header className="chd"><div className="grow"><h2>Voice clone</h2><p>Let the Twin answer voice notes in your voice.</p></div><Badge>Planned</Badge></header></section></div></div>}</Page>;
}
function TurnOn({ go }: { go: () => Promise<void> }) {
  const { close } = useOverlay();
  return <><h2>Turn on your Twin?</h2><ul className="ticks"><li><Icon n="check" s={17} /> <span>Customers&rsquo; messages to this business are sent to Google Gemini to write replies. On the free Gemini service, Google may use them to improve its products.</span></li><li><Icon n="check" s={17} /> <span>Its replies carry the Mariana Twin label.</span></li><li><Icon n="check" s={17} /> <span>Your personal chats are never sent.</span></li><li><Icon n="check" s={17} /> <span>You can take over any chat, or turn it off, at any time.</span></li></ul><div className="two"><Btn c="ghost" onClick={close}>Not now</Btn><Btn onClick={async () => { close(); await go(); }}>Turn on</Btn></div></>;
}
function Faq({ b, f }: { b: Biz; f?: { id: string; q: string; a: string } }) {
  const { close, toast } = useOverlay();
  return <><h2>{f ? 'Edit answer' : 'Add an answer'}</h2><Form save="Save answer" cancel={close} onSave={async (d) => { const r = await saveFaq(b.id, f?.id ?? null, d.q, d.a); if (!r.ok) return r.error; await refresh('twin'); close(); toast('Answer saved. The Twin will use it now'); }}><Field label="Customer asks" name="q" maxLength={160} defaultValue={f?.q} placeholder="Do you deliver?" /><Field label="Twin answers" name="a" area={3} maxLength={600} defaultValue={f?.a} placeholder="Yes. Delivery inside the Kathmandu Valley costs NPR 120." /></Form></>;
}
function Rules({ b, products, set }: { b: Biz; products: Product[]; set: { negotiate: boolean; bulk_qty: number; discount: number } }) {
  const { toast } = useOverlay(), [pid, setPid] = useState(products[0].id), p = products.find((x) => x.id === pid) ?? products[0], [floor, setFloor] = useState(''), [bulk, setBulk] = useState(String(set.bulk_qty)), [disc, setDisc] = useState(String(set.discount));
  useEffect(() => setFloor(String(p.product_rules?.floor ?? p.price)), [p.id, p.product_rules?.floor]); // eslint-disable-line
  const num = (v: string) => (/^\d{1,7}$/.test(v) ? +v : NaN), fl = num(floor), q = num(bulk), dc = num(disc), ok = fl > 0 && fl <= p.price && q > 1 && dc <= 90, off = Math.max(fl, Math.round(p.price * (1 - dc / 100)));
  const lo = Math.min(fl, off) - (p.price - fl || p.price * 0.1) * 0.6, x = (v: number) => `${((v - lo) / (p.price - lo)) * 100}%`;
  return <Form c={set.negotiate ? '' : 'dim'} save="Save rules" onSave={async () => { const r = await saveRules(b.id, { pid: p.id, floor, bulk_qty: bulk, discount: disc }); if (!r.ok) return r.error; await refresh('twin', 'products', 'product'); toast('Rules saved. Open offers were closed'); }}>
    <Select label="Product" name="pid" value={p.id} onChange={(e) => setPid(e.target.value)} options={products.map((i) => [i.id, i.name])} /><Field label="Lowest price you accept (NPR)" name="floor" inputMode="numeric" value={floor} onChange={(e) => setFloor(e.target.value)} hint={`Listed at ${npr(p.price)}. The Twin never offers less than this.`} />
    <div className="pair"><Field label="Bulk price from" name="bulk" inputMode="numeric" value={bulk} onChange={(e) => setBulk(e.target.value)} hint="Pieces" /><Field label="First discount" name="disc" inputMode="numeric" value={disc} onChange={(e) => setDisc(e.target.value)} hint="Percent" /></div>
    {ok ? <div className="rail"><div className="track"><i className="no" style={{ width: x(fl) }} /><i className="yes" style={{ left: x(fl), right: 0 }} /><b className="fl" style={{ left: x(fl) }} /><b className="of" style={{ left: x(off) }}><Twin s={30} /></b><b className="li" style={{ left: '100%' }} /></div><dl><div><dt><i className="k no" />Lowest</dt><dd>{npr(fl)}</dd></div><div><dt><i className="k of" />Twin offers</dt><dd>{npr(off)}</dd></div><div><dt><i className="k li" />Listed</dt><dd>{npr(p.price)}</dd></div></dl><p>For {q} pieces the Twin starts at <b>{npr(off)}</b> each. {off === fl ? 'That is already your lowest price.' : `If the customer bargains, it can go down to ${npr(fl)} and no further.`}</p></div> : <div className="rail bad"><p><Icon n="triangle-alert" s={18} /> Fix the values above to see how the Twin would answer.</p></div>}</Form>;
}
