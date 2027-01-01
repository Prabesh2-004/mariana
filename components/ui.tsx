'use client';
import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ICONS } from '@/lib/icons';
import { initialsSvg, productSvg, sceneSvg, twinMark } from '@/lib/art';
import type { Product } from '@/lib/types';

export const Icon = ({ n, s = 20 }: { n: string; s?: number }) => <svg className="ic" width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ICONS[n] ?? ICONS.info }} />;
/* Only our own drawings come through here. lib/art.ts escapes any name inside them. */
export const Svg = ({ html }: { html: string }) => <span className="svg" dangerouslySetInnerHTML={{ __html: html }} />;
/* The M alone on a white tile, for small places and dark backgrounds. */
export const Logo = ({ s = 36 }: { s?: number }) => <span className="logotile" style={{ width: s, height: s }}><img src="/logo-mark.webp" alt="" /></span>;
/* The whole logo with the name under it. */
export const FullLogo = ({ w }: { w: number }) => <img className="fulllogo" src="/logo.webp" alt="MARIANA" width={w} height={Math.round(w * 403 / 720)} />;
export const Twin = ({ s = 40, on = true }: { s?: number; on?: boolean }) => <Svg html={twinMark(s, on)} />;
/* Ask Cloudinary for a picture no larger than the place it is shown. */
export const sized = (url: string, w: number) => url.replace('/image/upload/', `/image/upload/c_limit,w_${w},q_auto/`);
export const Avatar = ({ name, url, color, c = 'md', children }: { name: string; url?: string | null; color?: string | null; c?: string; children?: ReactNode }) => <span className={`av ${c}`}>{url ? <img src={sized(url, 240)} alt="" /> : <Svg html={initialsSvg(name, color ?? undefined)} />}{children}</span>;
export const ProductPic = ({ p, color, view = 'front', src }: { p: Pick<Product, 'name' | 'images' | 'art' | 'bg' | 'colors'>; color?: string; view?: string; src?: string }) => (src ?? p.images[0]) ? <img className="art" src={sized(src ?? p.images[0], 800)} alt={p.name} loading="lazy" /> : <Svg html={productSvg(p, color, view)} />;
export const Scene = ({ url, art, wide }: { url?: string | null; art?: string | null; wide?: boolean }) => url ? <img className="art" src={sized(url, 1000)} alt="" /> : <Svg html={sceneSvg(art ?? 'rooftops', wide)} />;

type BtnP = { children: ReactNode; c?: string; i?: string; go?: string; onClick?: () => void; busy?: boolean; submit?: boolean; disabled?: boolean };
export function Btn({ children, c = '', i, go, onClick, busy, submit, disabled }: BtnP) {
  const inner = <>{i && <Icon n={i} s={18} />}<span>{busy ? 'One moment…' : children}</span></>;
  return go ? <Link href={go} className={`btn ${c}`} onClick={onClick}>{inner}</Link> : <button type={submit ? 'submit' : 'button'} className={`btn ${c}`} onClick={onClick} disabled={busy || disabled}>{inner}</button>;
}
export const IconBtn = ({ i, label, onClick, go, c = '', children, pressed }: { i: string; label: string; onClick?: () => void; go?: string; c?: string; children?: ReactNode; pressed?: boolean }) => go
  ? <Link href={go} className={`iconbtn ${c}`} aria-label={label} title={label}><Icon n={i} s={22} />{children}</Link>
  : <button type="button" className={`iconbtn ${c}`} aria-label={label} title={label} onClick={onClick} aria-pressed={pressed}><Icon n={i} s={22} />{children}</button>;
export const Badge = ({ children, k = '' }: { children: ReactNode; k?: string }) => <span className={`badge ${k}`}>{children}</span>;
export function Toggle({ on, set, label, sub }: { on: boolean; set: (v: boolean) => void; label: string; sub?: string }) {
  const id = useId();
  return <label className="row toggle" htmlFor={id}><span className="grow"><b>{label}</b>{sub && <small>{sub}</small>}</span><input id={id} type="checkbox" role="switch" checked={on} onChange={(e) => set(e.target.checked)} /></label>;
}
export const Empty = ({ i, title, text, children }: { i: string; title: string; text: string; children?: ReactNode }) => <div className="empty"><Icon n={i} s={30} /><h3>{title}</h3><p>{text}</p>{children}</div>;
export const Spin = () => <div className="spin" role="status" aria-label="Loading" />;
export const Failed = ({ retry }: { retry?: () => void }) => <Empty i="wifi-off" title="Could not load this" text="Check your connection and try again.">{retry && <Btn c="ghost small" onClick={retry}>Try again</Btn>}</Empty>;
type FieldP = { label: string; name: string; hint?: string; area?: number; prefix?: string; children?: ReactNode } & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'prefix'>;
export function Field({ label, name, hint, area, prefix, children, ...rest }: FieldP) {
  const id = useId(), input = <input id={id} name={name} autoComplete="off" {...rest} />;
  return <div className="field"><label htmlFor={id}>{label}</label>{children ? <div id={id}>{children}</div> : area ? <textarea id={id} name={name} rows={area} {...(rest as object)} /> : prefix ? <div className="affix"><span>{prefix}</span>{input}</div> : input}{hint && <small>{hint}</small>}</div>;
}
export function Select({ label, name, options, ...rest }: { label: string; name: string; options: [string, string][] } & React.SelectHTMLAttributes<HTMLSelectElement>) {
  const id = useId();
  return <div className="field"><label htmlFor={id}>{label}</label><select id={id} name={name} {...rest}>{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>;
}
export const Search = ({ value, set, label }: { value: string; set: (v: string) => void; label: string }) => <div className="search"><Icon n="search" s={18} /><input type="search" value={value} onChange={(e) => set(e.target.value)} placeholder={label} aria-label={label} autoComplete="off" /></div>;
export const Chips = ({ items, on, set }: { items: string[]; on: string; set: (v: string) => void }) => <div className="chips" role="group">{items.map((x) => <button key={x} type="button" className="chip" aria-pressed={x === on} onClick={() => set(x)}>{x}</button>)}</div>;
export const Row = ({ go, onClick, i, pic, title, sub, end, c = '' }: { go?: string; onClick?: () => void; i?: string; pic?: ReactNode; title: ReactNode; sub?: ReactNode; end?: ReactNode; c?: string }) => {
  const inner = <>{pic ?? (i && <span className="lic"><Icon n={i} /></span>)}<span className="grow"><b>{title}</b>{sub && <small>{sub}</small>}</span>{end === undefined ? (go && <Icon n="chevron-right" s={18} />) : end}</>;
  return go ? <Link href={go} className={`row ${c}`}>{inner}</Link> : onClick ? <button type="button" className={`row ${c}`} onClick={onClick}>{inner}</button> : <div className={`row ${c}`}>{inner}</div>;
};
export function useBack(fallback = '/home') {
  const r = useRouter();
  return () => { if (typeof window !== 'undefined' && sessionStorage.getItem('depth') && Number(sessionStorage.getItem('depth')) > 1) r.back(); else r.replace(fallback); };
}
export function Page({ title, sub, right, back, children, c = '' }: { title?: ReactNode; sub?: ReactNode; right?: ReactNode; back?: string; children: ReactNode; c?: string }) {
  const goBack = useBack(back);
  return <main id="main"><div className={`page ${c}`}>{!title && back && <button type="button" className="iconbtn floatback" aria-label="Back" onClick={goBack}><Icon n="arrow-left" /></button>}{title && <header className="phead">{back && <button type="button" className="iconbtn backbtn" aria-label="Back" onClick={goBack}><Icon n="arrow-left" /></button>}<div className="grow"><h1>{title}</h1>{sub && <p>{sub}</p>}</div>{right}</header>}{children}</div></main>;
}
/* A form that shows the server's own message when something is wrong. */
export function Form({ onSave, children, save, c = '', cancel, danger }: { onSave: (d: Record<string, string>, f: FormData) => Promise<string | void>; children: ReactNode; save: string; c?: string; cancel?: () => void; danger?: boolean }) {
  const [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  return <form className={c} noValidate onSubmit={async (e) => {
    e.preventDefault(); if (busy) return;
    const f = new FormData(e.currentTarget); setBusy(true); setErr('');
    try { setErr((await onSave(Object.fromEntries([...f].filter(([, v]) => typeof v === 'string')) as Record<string, string>, f)) || ''); } catch { setErr('We could not reach the server. Please try again.'); } finally { setBusy(false); }
  }}>{children}{err && <p className="err" role="alert">{err}</p>}{cancel ? <div className="two"><Btn c="ghost" onClick={cancel}>Cancel</Btn><Btn submit busy={busy} c={danger ? 'danger' : ''}>{save}</Btn></div> : <Btn submit busy={busy} c={danger ? 'danger' : ''}>{save}</Btn>}</form>;
}

/* ---------- Bottom sheet and toast ---------- */
type Overlay = { open: (label: string, node: ReactNode) => void; close: () => void; toast: (m: string, k?: 'ok' | 'info' | 'bad') => void };
const Ctx = createContext<Overlay>(null!);
export const useOverlay = () => useContext(Ctx);
export function OverlayProvider({ children }: { children: ReactNode }) {
  const [sheet, setSheet] = useState<{ label: string; node: ReactNode } | null>(null), [t, setT] = useState<{ m: string; k: string; show: boolean }>({ m: '', k: 'ok', show: false });
  const box = useRef<HTMLDivElement>(null), from = useRef<HTMLElement | null>(null), timer = useRef<ReturnType<typeof setTimeout>>(undefined), path = usePathname();
  const open = useCallback((label: string, node: ReactNode) => { from.current ??= document.activeElement as HTMLElement; setSheet({ label, node }); }, []);
  const close = useCallback(() => { setSheet(null); const f = from.current; from.current = null; setTimeout(() => f?.isConnected && f.focus({ preventScroll: true })); }, []);
  const toast = useCallback((m: string, k = 'ok') => { setT({ m, k, show: true }); clearTimeout(timer.current); timer.current = setTimeout(() => setT((x) => ({ ...x, show: false })), 3000); }, []);
  useEffect(() => { setSheet(null); from.current = null; const d = Number(sessionStorage.getItem('depth') || 0); sessionStorage.setItem('depth', String(d + 1)); }, [path]);
  useEffect(() => { if (sheet) box.current?.focus({ preventScroll: true }); }, [sheet]);
  const keys = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') { e.stopPropagation(); close(); }
    if (e.key !== 'Tab') return;
    const f = [...box.current!.querySelectorAll<HTMLElement>('a[href],button:not(:disabled),input:not(:disabled),select,textarea')].filter((x) => x.offsetParent), a = f[0], z = f.at(-1);
    if (e.shiftKey && (document.activeElement === a || document.activeElement === box.current)) { e.preventDefault(); z?.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a?.focus(); }
  };
  return <Ctx.Provider value={{ open, close, toast }}><div inert={!!sheet} style={{ height: '100%' }}>{children}</div>
    {sheet && <div className="scrim" onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}><div className="sheet" role="dialog" aria-modal="true" aria-label={sheet.label} tabIndex={-1} ref={box} onKeyDown={keys}><button type="button" className="iconbtn close" aria-label="Close" onClick={close}><Icon n="x" /></button>{sheet.node}</div></div>}
    <div id="toast" role="status" aria-live="polite" className={`${t.show ? 'show' : ''} ${t.k}`}><Icon n={t.k === 'ok' ? 'circle-check' : t.k === 'bad' ? 'triangle-alert' : 'info'} /><span>{t.m}</span></div></Ctx.Provider>;
}
