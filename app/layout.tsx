import type { Metadata, Viewport } from 'next';
import './design.css';
import './globals.css';

export const metadata: Metadata = { title: { default: 'MARIANA', template: '%s · MARIANA' }, description: 'Chat with friends, run your shop, and let your Mariana Twin answer customers when you are busy.' };
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', interactiveWidget: 'resizes-content', themeColor: '#0a4a57' };

export default function Root({ children }: { children: React.ReactNode }) {
  return <html lang="en" data-theme="light" suppressHydrationWarning><body><div className="stage"><div className="phone">{children}</div></div></body></html>;
}
