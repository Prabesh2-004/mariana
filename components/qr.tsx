'use client';
import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
/* A real code that opens this profile or shop. */
export function QR({ path }: { path: string }) {
  const [svg, set] = useState('');
  useEffect(() => { void QRCode.toString((process.env.NEXT_PUBLIC_SITE_URL || location.origin).replace(/\/$/, '') + path, { type: 'svg', margin: 0, color: { dark: '#063a43', light: '#ffffff' } }).then(set); }, [path]);
  return <span role="img" aria-label="QR code" style={{ display: 'block', aspectRatio: '1', width: '100%', padding: 0 }} dangerouslySetInnerHTML={{ __html: svg }} />;
}
