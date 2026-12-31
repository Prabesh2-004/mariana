import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/server/db';
import { Welcome } from '@/components/entry';
export default async function Page() { if (await currentUser()) redirect('/home'); return <Welcome />; }
