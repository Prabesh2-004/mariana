import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/server/db';
import { Register } from '@/components/entry';
export const metadata = { title: 'Create account' };
export default async function Page() { if (await currentUser()) redirect('/home'); return <Register />; }
