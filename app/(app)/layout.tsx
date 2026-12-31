import { AppShell } from '@/components/app';

/* Nothing here waits for the server: the browser reads the session and the data itself,
   so every screen can be served from the CDN. Row level security guards the data. */
export const maxDuration = 60; // the Twin replies after a message is saved
export default function Layout({ children }: { children: React.ReactNode }) { return <AppShell>{children}</AppShell>; }
