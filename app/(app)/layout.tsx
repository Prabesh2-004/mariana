import { redirect } from 'next/navigation';
import { currentUser, userDb } from '@/lib/server/db';
import { AppShell } from '@/components/app';
import type { Private, Profile } from '@/lib/types';

export default async function Layout({ children }: { children: React.ReactNode }) {
  const u = await currentUser();
  if (!u) redirect('/');
  const db = await userDb();
  const [{ data: me }, { data: priv }] = await Promise.all([db.from('profiles').select('*').eq('id', u.id).maybeSingle(), db.from('profile_private').select('*').eq('user_id', u.id).maybeSingle()]);
  if (!me || !priv) redirect('/login');
  return <AppShell me={me as Profile} priv={priv as Private}>{children}</AppShell>;
}
