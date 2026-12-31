'use client';
import { useApp } from '@/components/app';
import { QR } from '@/components/qr';
import { Avatar, Btn, Logo, Page, useOverlay } from '@/components/ui';
export default function Pass() {
  const { face, biz, me, priv } = useApp(), { toast } = useOverlay(), path = biz ? `/shop/${biz.id}` : `/u/${me.handle}`;
  if (!biz && !priv.privacy.qr) return <Page title="QR Pass" back="/profile"><p className="note">Your QR Pass is off. Turn on “Allow contact by QR Pass” in Settings to use it.</p><Btn go="/settings">Open Settings</Btn></Page>;
  return <Page title="QR Pass" sub="Someone who scans this can open your profile." back="/profile"><section className="pass"><header><Logo s={34} /><b>MARIANA</b><span>{biz ? 'Business' : 'Personal'}</span></header><div className="qrbox"><QR path={path} /></div><footer><Avatar name={face.name} url={face.pic} color={face.color} /><span><b>{face.name}</b><small>@{face.handle}</small></span></footer></section>
    <div className="acts center"><Btn c="ghost" i="copy" onClick={() => navigator.clipboard.writeText(location.origin + path).then(() => toast('Link copied'), () => toast('Could not copy the link', 'bad'))}>Copy link</Btn></div></Page>;
}
