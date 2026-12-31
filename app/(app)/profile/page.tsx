'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useApp } from '@/components/app';
import { QR } from '@/components/qr';
import { BizForm, PhotoPick } from '@/components/shop';
import { Avatar, Btn, Field, Form, Page, Row, useOverlay } from '@/components/ui';
import { useFollowers } from '@/lib/data';
import { plural } from '@/lib/format';
import { saveProfile } from '@/app/actions/account';
export default function Profile() {
  const { me, priv, biz, bizs, face, T } = useApp(), { open } = useOverlay(), fans = useFollowers(biz?.id).data ?? 0;
  const facts: [string, string][] = biz ? [['Category', biz.category], ['Shops', biz.shops.map((s) => s.name).join(', ')], ['Email', biz.email || 'Not added'], ['Followers', fans.toLocaleString('en-IN')]] : [['Phone', priv.phone || 'Not added'], ['City', me.city || 'Not added'], ['Also runs', bizs.map((b) => b.name).join(', ') || 'No business yet']];
  return <Page c="widepage"><section className="idcard"><div className="idmain"><Avatar name={face.name} url={face.pic} color={face.color} c="xxl" /><div><h1>{face.name}</h1><p className="handle">@{face.handle}</p><p>{biz ? biz.bio : me.bio}</p><div className="acts"><Btn c="light" i="pencil" onClick={() => (biz ? open('Edit business', <BizForm b={biz} />) : open('Edit profile', <EditMe />))}>Edit profile</Btn><Btn c="clear" i="settings" go="/settings">Settings</Btn></div></div></div><Link className="qrmini" href="/qr"><span><QR path={biz ? `/shop/${biz.id}` : `/u/${me.handle}`} /></span><b>QR Pass</b></Link></section>
    <h2>{biz ? 'Business information' : 'Personal information'}</h2><dl className="card sumlist">{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
    <h2>Tools</h2><div className="card list">{biz && <Row go="/twin" i="bot" title={T('Mariana Twin')} sub={biz.twin_on ? 'On' : 'Off'} />}<Row go="/orders" i="package" title={T(biz ? 'Orders' : 'My orders')} /><Row go="/vault" i="folder-lock" title={T('Vault')} /><Row go="/megaphone" i="megaphone" title={T('Megaphone')} /><Row go="/connected" i="link" title="Connected accounts" sub="Planned" /><Row go="/planned" i="layout-grid" title="Planned features" sub="Voice, calls, offline and more" /><Row go="/help" i="circle-help" title={T('Help and support')} /></div>{bizs.length > 0 && !biz && <p className="hint">You run {plural(bizs.length, 'business', 'businesses')}. Switch from the Menu.</p>}</Page>;
}
function EditMe() {
  const { me, priv } = useApp(), { close, toast } = useOverlay(), r = useRouter(), [pic, setPic] = useState(me.avatar_url);
  return <><h2>Edit profile</h2><Form save="Save profile" cancel={close} onSave={async (d) => { const x = await saveProfile({ name: d.name, handle: d.handle, bio: d.bio, city: d.city, phone: d.phone, avatar_url: pic }); if (!x.ok) return x.error; r.refresh(); close(); toast('Profile saved'); }}><PhotoPick label="Change photo" url={pic} set={setPic} name={me.name} /><Field label="Name" name="name" maxLength={40} defaultValue={me.name} /><Field label="Mariana Handle" name="handle" prefix="@" maxLength={20} autoCapitalize="none" defaultValue={me.handle} hint="Changing it breaks your old QR Pass." /><Field label="About" name="bio" area={3} maxLength={140} defaultValue={me.bio} /><Field label="City" name="city" maxLength={60} defaultValue={me.city} /><Field label="Phone (optional)" name="phone" type="tel" maxLength={20} defaultValue={priv.phone} hint="Hidden unless you show it in Settings." /></Form></>;
}
