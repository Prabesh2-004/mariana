'use client';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { mutate } from 'swr';
import { db } from '@/lib/supabase';
import { refresh, useChats, useMe, useMyBiz, useOrders } from '@/lib/data';
import type { Biz, Message, Private, Profile } from '@/lib/types';
import { quiet } from '@/lib/quiet';
import { createBusiness, saveShop } from '@/app/actions/business';
import { Avatar, Btn, Failed, Field, Form, Icon, IconBtn, Logo, Row, Select, Spin, Twin, OverlayProvider, useOverlay } from './ui';
import { plural } from '@/lib/format';

const NE: Record<string, string> = { Stories: 'स्टोरी', Hubs: 'हब', Profile: 'प्रोफाइल', 'Mariana Twin': 'मारियाना ट्विन', Megaphone: 'घोषणा', Vault: 'भल्ट', Orders: 'अर्डर', 'My orders': 'मेरा अर्डर', Settings: 'सेटिङ', Search: 'खोज्नुहोस्', Chats: 'कुराकानी', Notifications: 'सूचना', 'Help and support': 'सहायता', Shop: 'पसल', Shops: 'पसलहरू', Menu: 'मेनु', Products: 'सामान' };
type App = { me: Profile; priv: Private; bizs: Biz[]; biz: Biz | null; last: Biz | null; use: (id: string | null) => void; T: (s: string) => string; face: { name: string; handle: string; pic: string | null; color: string | null } };
const Ctx = createContext<App>(null!);
/* biz is the business in use, or null while the person acts as themselves. */
export const useApp = () => useContext(Ctx);

const TOP = ['/home', '/stories', '/shop', '/hubs', '/twin', '/orders', '/megaphone', '/vault', '/settings', '/profile'];
export function AppShell({ children }: { children: ReactNode }) {
  const { data: who, error, mutate: again } = useMe(), go = who && 'go' in who ? who.go : null;
  useEffect(() => { if (go) window.location.replace(go); }, [go]);
  if (who && 'me' in who && who.me) return <Shell me={who.me} priv={who.priv} key={who.me.id}>{children}</Shell>;
  return <div id="app" className="bare">{error && !go ? <Failed retry={() => again()} /> : <Spin />}</div>;
}
function Shell({ me, priv, children }: { me: Profile; priv: Private; children: ReactNode }) {
  const { data: bizs } = useMyBiz(me.id), path = usePathname(), [cur, setCur] = useState<string | null>(null), [last, setLast] = useState<string | null>(null);
  useEffect(() => { try { setCur(localStorage.getItem('biz')); setLast(localStorage.getItem('lastBiz')); } catch { /* storage blocked */ } }, []);
  useEffect(() => { document.documentElement.dataset.theme = priv.theme; document.documentElement.lang = priv.lang; }, [priv.theme, priv.lang]);
  useEffect(() => { const beat = () => { if (!document.hidden) void quiet('beat').catch(() => {}); }; beat(); const t = setInterval(beat, 60000); return () => clearInterval(t); }, []);
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>; const due = new Set<string>();
    const soon = (...k: string[]) => { k.forEach((x) => due.add(x)); clearTimeout(t); t = setTimeout(() => { refresh(...due); due.clear(); }, 120); };
    const ch = db.channel('live')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, ({ new: m }) => {
        const row = m as Message;
        void mutate((k) => Array.isArray(k) && k[0] === 'msgs' && k[1] === row.conv_id, (l?: Message[]) => l && (l.some((x) => x.id === row.id) ? l : [...l, row]), { revalidate: (l) => !l });
        soon('chats', 'activity');
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'conversations' }, () => soon('conv', 'chats'))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'conv_reads' }, () => soon('conv'))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'twin_drafts' }, () => soon('conv'))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, () => soon('orders', 'order', 'products', 'product'))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications' }, () => soon('notes'))
      .subscribe((s) => { if (s === 'SUBSCRIBED') soon('chats', 'msgs', 'conv', 'notes'); });
    return () => { clearTimeout(t); void db.removeChannel(ch); };
  }, []);
  const app = useMemo<App | null>(() => {
    if (!bizs) return null;
    const biz = bizs.find((b) => b.id === cur) ?? null;
    return { me, priv, bizs, biz, last: biz ?? bizs.find((b) => b.id === last) ?? bizs[0] ?? null,
      use: (id) => { setCur(id); if (id) setLast(id); try { if (id) { localStorage.setItem('biz', id); localStorage.setItem('lastBiz', id); } else localStorage.removeItem('biz'); } catch { /* storage blocked */ } },
      T: (s) => (priv.lang === 'ne' && NE[s]) || s,
      face: biz ? { name: biz.name, handle: biz.handle, pic: biz.logo_url, color: biz.color } : { name: me.name, handle: me.handle, pic: me.avatar_url, color: null } };
  }, [bizs, cur, last, me, priv]);
  if (!app) return <div id="app" className="bare"><Spin /></div>;
  const top = TOP.includes(path), full = path.startsWith('/story/');
  return <Ctx.Provider value={app}><OverlayProvider><div id="app" className={`${app.biz ? 'biz ' : ''}${full ? 'full' : top ? 'top' : 'deep'}`}>{!full && <Side path={path} />}{children}{top && <Tabs path={path} />}</div></OverlayProvider></Ctx.Provider>;
}

/* What the tabs and the sidebar both show: the four daily places and how much is waiting. */
function useNav() {
  const { biz, me } = useApp(), unread = (useChats(biz?.id ?? null).data ?? []).filter((c) => c.unread > 0 && !c.muted).length;
  const wait = (useOrders(me.id, biz?.id ?? null).data ?? []).filter((o) => o.status === (biz ? 'awaiting' : 'offered')).length;
  const items: [string, string, string, number][] = [['/home', 'message-circle', 'Chats', unread], ['/stories', 'circle-play', 'Stories', 0], ['/shop', 'store', biz ? 'Shop' : 'Shops', 0], ['/hubs', 'users', 'Hubs', 0]];
  return { items, wait };
}
const NavLink = ({ to, i, pic, label, n = 0, here }: { to: string; i?: string; pic?: ReactNode; label: string; n?: number; here: boolean }) => <Link href={to} className="nv" title={label} aria-current={here ? 'page' : undefined}><span className="ni">{pic ?? <Icon n={i!} s={23} />}{n > 0 && <i className="count">{n}<span className="sr"> new</span></i>}</span><b>{label}</b></Link>;
/* Which sidebar place a deeper page belongs to. */
const HOME_OF: Record<string, string> = { chat: '/home', search: '/home', product: '/shop', hub: '/hubs', thread: '/hubs', doc: '/vault' };
function Side({ path }: { path: string }) {
  const { T, biz, bizs, last, me, use } = useApp(), { open, toast } = useOverlay(), { items, wait } = useNav(), r = useRouter(), [mini, setMini] = useState(false), [shut, setShut] = useState(false);
  useEffect(() => { try { setMini(localStorage.getItem('mini') === '1'); } catch { /* storage blocked */ } }, []);
  const fold = () => { setMini(!mini); try { localStorage.setItem('mini', mini ? '0' : '1'); } catch { /* storage blocked */ } };
  const seg = path.split('/')[1], at = HOME_OF[seg] ?? `/${seg}`, pick = (id: string | null, name: string) => { use(id); r.push('/home'); toast(`Now using ${name}`); };
  return <aside className={`side ${mini ? 'mini' : ''}`}><div className="shead2"><Logo s={38} /><b>MARIANA</b><IconBtn i="panel-left" label={mini ? 'Show names' : 'Make sidebar smaller'} onClick={fold} /></div>
    <nav aria-label="Main">{items.map(([to, i, l, n]) => <NavLink key={to} to={to} i={i} label={T(l)} n={n} here={at === to} />)}</nav>
    <button type="button" className="grp" aria-expanded={!shut} aria-label={biz ? 'Shop tools' : 'My tools'} onClick={() => setShut(!shut)}><span>{biz ? 'Shop tools' : 'My tools'}</span><Icon n="chevron-right" s={18} /></button>
    {!shut && <nav aria-label="Tools">{biz && <NavLink to="/twin" pic={<Twin s={25} on={biz.twin_on} />} label={T('Mariana Twin')} here={at === '/twin' || at === '/activity'} />}<NavLink to="/orders" i="package" label={T(biz ? 'Orders' : 'My orders')} n={wait} here={at === '/orders'} /><NavLink to="/megaphone" i="megaphone" label={T('Megaphone')} here={at === '/megaphone'} /><NavLink to="/vault" i="folder-lock" label={T('Vault')} here={at === '/vault'} /></nav>}
    <div className="acct"><button type="button" aria-pressed={!biz} title={me.name} onClick={() => pick(null, me.name)}><Avatar name={me.name} url={me.avatar_url} c="sm" /><span className="grow"><b>{me.name}</b><small>Personal</small></span></button>
      {last && <button type="button" aria-pressed={!!biz} title={last.name} onClick={() => pick(last.id, last.name)}><Avatar name={last.name} url={last.logo_url} color={last.color} c="sm" /><span className="grow"><b>{last.name}</b><small>Business</small></span></button>}
      <button type="button" title={bizs.length ? 'Change or create business' : 'Create a business'} onClick={() => (bizs.length ? open('Businesses and shops', <Places choose />) : open('Create a business', <NewBiz />))}><Icon n="store" s={22} /><span className="grow">{bizs.length ? 'Change or create business' : 'Create a business'}</span></button>
      <Link href="/profile" title="Profile and settings"><Icon n="settings" s={22} /><span className="grow">Profile and settings</span></Link></div></aside>;
}

function Tabs({ path }: { path: string }) {
  const { T } = useApp(), { open } = useOverlay(), { items, wait } = useNav(), here = items.some(([to]) => to === path);
  return <nav className="tabs" aria-label="Main">{items.map(([to, i, l, n]) => <NavLink key={to} to={to} i={i} label={T(l)} n={n} here={path === to} />)}
    <button type="button" className="nv" aria-current={here ? undefined : 'page'} onClick={() => open('Menu', <Menu />)}><span className="ni"><Icon n="menu" s={23} />{wait > 0 && <i className="count">{wait}<span className="sr"> orders waiting</span></i>}</span><b>{T('Menu')}</b></button></nav>;
}
const Check = ({ on }: { on: boolean }) => (on ? <Icon n="check" s={22} /> : null);
export function Accounts({ stay }: { stay?: boolean }) {
  const { me, bizs, biz, use } = useApp(), { close, toast } = useOverlay(), r = useRouter();
  const pick = (id: string | null, name: string) => { use(id); close(); if (!stay) r.push('/home'); toast(`Now using ${name}`); };
  return <><button type="button" className="row" aria-pressed={!biz} onClick={() => pick(null, me.name)}><Avatar name={me.name} url={me.avatar_url} /><span className="grow"><b>{me.name}</b><small>Personal</small></span><Check on={!biz} /></button>
    {bizs.map((b) => <button key={b.id} type="button" className="row" aria-pressed={biz?.id === b.id} onClick={() => pick(b.id, b.name)}><Avatar name={b.name} url={b.logo_url} color={b.color} /><span className="grow"><b>{b.name}</b><small>Business, {plural(b.shops.length, 'shop')}</small></span><Check on={biz?.id === b.id} /></button>)}</>;
}
function Menu() {
  const { T, biz, bizs, me } = useApp(), { open } = useOverlay(), wait = (useOrders(me.id, biz?.id ?? null).data ?? []).filter((o) => o.status === (biz ? 'awaiting' : 'offered')).length;
  return <><h2>{T('Menu')}</h2><div className="menu"><Accounts />
    <Row i="store" title={bizs.length ? 'Businesses and shops' : 'Create a business'} sub={bizs.length ? 'Add a business or a shop' : 'Sell, take orders and use the Twin'} end={<Icon n="chevron-right" s={18} />} onClick={() => (bizs.length ? open('Businesses and shops', <Places />) : open('Create a business', <NewBiz />))} /><hr />
    {biz && <Row go="/twin" pic={<span className="lic"><Twin s={26} on={biz.twin_on} /></span>} title={T('Mariana Twin')} sub={biz.twin_on ? `On. Answers for ${biz.name}` : 'Off'} />}
    <Row go="/orders" i="package" title={T(biz ? 'Orders' : 'My orders')} sub={wait ? `${wait} waiting for you` : undefined} /><Row go="/megaphone" i="megaphone" title={T('Megaphone')} sub={biz ? 'Tell all your customers at once' : 'News from shops you follow'} /><Row go="/vault" i="folder-lock" title={T('Vault')} sub="Saved papers and receipts" /><hr />
    <Row go="/profile" i="user" title={T('Profile')} sub="QR Pass, edit profile, help" /><Row go="/settings" i="settings" title={T('Settings')} /></div></>;
}
/* choose: also offers the accounts to switch to, for the sidebar. The phone Menu lists them itself. */
export function Places({ choose }: { choose?: boolean }) {
  const { bizs } = useApp(), { open } = useOverlay();
  return <><h2>Businesses and shops</h2><div className="menu">{choose && <><Accounts /><hr /></>}{bizs.map((b) => <section className="bizgroup" key={b.id}><header><Avatar name={b.name} url={b.logo_url} color={b.color} c="sm" /><h3>{b.name}</h3></header>
    {b.shops.map((s) => <Row key={s.id} i="map-pin" title={s.name} sub={s.address} end={<Icon n="pencil" s={18} />} onClick={() => open('Edit shop', <ShopForm biz={b} id={s.id} />)} />)}
    <Row c="addrow" i="plus" title="Add a shop" onClick={() => open('Add a shop', <ShopForm biz={b} />)} /></section>)}</div><Btn i="plus" onClick={() => open('Create a business', <NewBiz />)}>Create a business</Btn></>;
}
const COLORS = [['#0a5560', 'Teal'], ['#8a2f4f', 'Plum'], ['#2e6b4f', 'Green'], ['#6a4a9c', 'Violet'], ['#a34a1f', 'Brick'], ['#2c5f8a', 'Blue']];
export const CATS = ['Clothing', 'Food and drinks', 'Handicrafts', 'Beauty', 'Electronics', 'Services', 'Shop'];
export function NewBiz() {
  const { use, me } = useApp(), { close, toast } = useOverlay(), r = useRouter();
  return <><h2>Create a business</h2><Form save="Create business" cancel={close} onSave={async (d) => {
    const x = await createBusiness({ name: d.name, category: d.category, address: d.address, color: d.color }); if (!x.ok) return x.error;
    await mutate(['mybiz', me.id]); use(x.data); close(); r.push('/shop'); toast(`${d.name.trim()} is ready`);
  }}><Field label="Business name" name="name" maxLength={30} placeholder="Laligurans Crafts" /><Select label="What do you sell?" name="category" options={CATS.map((c) => [c, c === 'Shop' ? 'Something else' : c])} /><Field label="Address of your first shop" name="address" maxLength={60} placeholder="Lazimpat, Kathmandu" />
    <fieldset className="colorpick"><legend>Colour</legend>{COLORS.map(([c, n], i) => <label key={c} style={{ '--c': c } as React.CSSProperties}><input type="radio" name="color" value={c} defaultChecked={!i} /><span className="sr">{n}</span></label>)}</fieldset></Form></>;
}
function ShopForm({ biz, id }: { biz: Biz; id?: string }) {
  const { close, toast } = useOverlay(), s = biz.shops.find((x) => x.id === id);
  return <><h2>{s ? 'Edit shop' : 'Add a shop'}</h2><p>For {biz.name}. All its shops share the same chats, orders and Twin.</p><Form save={s ? 'Save' : 'Add shop'} cancel={close} onSave={async (d) => {
    const x = await saveShop(biz.id, id ?? null, { name: d.name, address: d.address, phone: d.phone }); if (!x.ok) return x.error;
    await refresh('mybiz', 'biz', 'bizs'); close(); toast('Shop saved');
  }}><Field label="Shop name" name="name" maxLength={30} defaultValue={s?.name} placeholder="Bhaktapur shop" /><Field label="Address" name="address" maxLength={60} defaultValue={s?.address} placeholder="Durbar Square, Bhaktapur" /><Field label="Phone (optional)" name="phone" type="tel" maxLength={20} defaultValue={s?.phone} /></Form></>;
}
