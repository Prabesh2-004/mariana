import { redirect } from 'next/navigation';
import { admin, currentUser } from '@/lib/server/db';
import { Login } from '@/components/entry';
export const metadata = { title: 'Log in' };
export default async function Page() {
  const u = await currentUser();
  if (u && (await admin.from('profiles').select('id').eq('id', u.id).maybeSingle()).data) redirect('/home');
  return <Login step={u ? 'profile' : 'login'} />;
}
