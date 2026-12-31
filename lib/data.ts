'use client';
import useSWR, { mutate } from 'swr';
import { db } from './supabase';
import type { Activity, Biz, Chat, Doc, Hub, Message, Note, Order, Private, Product, Profile, Story } from './types';

const get = async <T,>(q: PromiseLike<{ data: unknown; error: { message: string } | null }>) => { const r = await q; if (r.error) throw new Error(r.error.message); return r.data as T; };
/* Refresh every list whose name is given, for example after a save. */
export const refresh = (...names: string[]) => mutate((k) => Array.isArray(k) && names.includes(k[0]));
/* Who is signed in, or why nobody is. */
export const useMe = () => useSWR(['me'], async () => {
  const { data: { session }, error } = await db.auth.getSession();
  if (error && !session && error.name === 'AuthRetryableFetchError') throw error; // offline is not signed out
  if (!session) return { go: '/' as const };
  const id = session.user.id, [me, priv] = await Promise.all([get<Profile | null>(db.from('profiles').select('*').eq('id', id).maybeSingle()), get<Private | null>(db.from('profile_private').select('phone,privacy,notif,lang,theme').eq('user_id', id).maybeSingle())]);
  return me && priv ? { me, priv } : { go: '/login' as const };
});
const BIZ = '*, shops(*)', BIZ_MINI = 'id,name,logo_url,color,owner_id';

export const useMyBiz = (me: string) => useSWR(['mybiz', me], () => get<Biz[]>(db.from('businesses').select(BIZ).eq('owner_id', me).order('created_at').order('created_at', { referencedTable: 'shops' })));
export const useBiz = (id?: string | null) => useSWR(id ? ['biz', id] : null, () => get<Biz | null>(db.from('businesses').select(BIZ).eq('id', id!).maybeSingle()));
export const useAllBiz = () => useSWR(['bizs'], () => get<Biz[]>(db.from('businesses').select(BIZ).order('created_at', { ascending: false }).limit(100)));
export const useFollows = () => useSWR(['follows'], async () => (await get<{ business_id: string }[]>(db.from('follows').select('business_id'))).map((f) => f.business_id));
export const useFollowers = (id?: string) => useSWR(id ? ['followers', id] : null, () => get<number>(db.rpc('follower_count', { b: id })));
export const useProducts = (biz?: string | null) => useSWR(biz ? ['products', biz] : null, () => get<Product[]>(db.from('products').select('*, product_rules(floor)').eq('business_id', biz!).eq('archived', false).order('created_at')));
export const useProduct = (id?: string | null) => useSWR(id ? ['product', id] : null, () => get<Product | null>(db.from('products').select('*, product_rules(floor)').eq('id', id!).maybeSingle()));
export const useChats = (biz: string | null) => useSWR(['chats', biz], () => get<Chat[]>(db.rpc('chat_list', { b: biz })), { refreshInterval: 30000 });
export type ConvRow = { id: string; kind: 'direct' | 'shop'; user_a: string | null; user_b: string | null; business_id: string | null; customer_id: string | null; product_id: string | null; neg: { pid: string; qty: number; offer: number; status: string } | null; twin_paused: boolean; twin_for: string | null; businesses: Biz | null; conv_reads: { user_id: string; last_read_at: string }[]; conv_prefs: { muted: boolean }[]; twin_drafts: { ask: string; reply: string; plan: { order?: unknown } } | null };
export const useConv = (id: string) => useSWR(['conv', id], () => get<ConvRow | null>(db.from('conversations').select(`*, businesses(${BIZ}), conv_reads(user_id,last_read_at), conv_prefs(muted), twin_drafts(ask,reply,plan)`).eq('id', id).maybeSingle()));
export const useMessages = (id: string, n: number) => useSWR(['msgs', id, n], async () => (await get<Message[]>(db.from('messages').select('*').eq('conv_id', id).order('created_at', { ascending: false }).limit(n))).reverse(), { refreshInterval: 30000, keepPreviousData: true });
const ORDER = `*, products(*, product_rules(floor)), businesses(${BIZ_MINI})`;
export const useOrders = (me: string, biz: string | null) => useSWR(['orders', me, biz], () => get<Order[]>((biz ? db.from('orders').select(ORDER).eq('business_id', biz) : db.from('orders').select(ORDER).eq('customer_id', me)).order('created_at', { ascending: false }).limit(200)));
export const useOrder = (id: string) => useSWR(['order', id], () => get<Order | null>(db.from('orders').select(ORDER).eq('id', id).maybeSingle()));
export const useStories = () => useSWR(['stories'], () => get<Story[]>(db.from('stories').select(`*, businesses(${BIZ}), profiles!author_id(*), products(*)`).order('created_at').limit(500)), { refreshInterval: 60000 });
export const useSeen = () => useSWR(['seen'], async () => (await get<{ story_id: string }[]>(db.from('story_views').select('story_id').limit(1000))).map((s) => s.story_id));
export const useHubs = () => useSWR(['hubs'], () => get<Hub[]>(db.rpc('hub_list')));
export const useThreads = (hub: string) => useSWR(['threads', hub], () => get<{ id: string; title: string; last_at: string; posts: { author_name: string; text: string; created_at: string }[] }[]>(db.from('threads').select('id,title,last_at,posts(author_name,text,created_at)').eq('hub_id', hub).order('last_at', { ascending: false }).limit(50)));
export const useNotes = (biz: string | null) => useSWR(['notes', biz], () => get<Note[]>((biz ? db.from('notifications').select('*').eq('business_id', biz) : db.from('notifications').select('*').is('business_id', null)).order('visible_at', { ascending: false }).limit(100)), { refreshInterval: 60000 });
export const useAnns = (biz: string | null) => useSWR(['anns', biz], () => get<{ id: string; title: string; body: string; audience: string; publish_at: string; product_id: string | null; businesses: Biz; products: Product | null }[]>((biz ? db.from('announcements').select(`*, businesses(${BIZ_MINI}), products(*)`).eq('business_id', biz) : db.from('announcements').select(`*, businesses(${BIZ_MINI}), products(*)`)).order('publish_at', { ascending: false }).limit(100)));
export const useDocs = (biz: string | null) => useSWR(['docs', biz], () => get<Doc[]>((biz ? db.from('docs').select('*').eq('business_id', biz) : db.from('docs').select('*').is('business_id', null)).order('created_at', { ascending: false })));
export const useActivity = (biz: string | null) => useSWR(biz ? ['activity', biz] : null, () => get<Activity[]>(db.from('twin_activity').select('*').eq('business_id', biz!).order('created_at', { ascending: false }).limit(100)));
export const useTwin = (biz: string | null) => useSWR(biz ? ['twin', biz] : null, async () => ({
  set: await get<{ lang: string; negotiate: boolean; bulk_qty: number; discount: number }>(db.from('twin_settings').select('*').eq('business_id', biz!).single()),
  faqs: await get<{ id: string; q: string; a: string }[]>(db.from('faqs').select('id,q,a').eq('business_id', biz!).order('created_at')),
}));
