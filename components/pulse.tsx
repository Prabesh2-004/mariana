'use client';
import { useMemo } from 'react';
import Link from 'next/link';
import { useApp } from './app';
import { Avatar, Icon, ProductPic, Scene, Svg } from './ui';
import { railSvg, storefrontSvg } from '@/lib/art';
import { useFollows, useSeen, useStories } from '@/lib/data';
import type { Story } from '@/lib/types';

export type Group = { key: string; name: string; pic: string | null; color: string | null; slides: Story[]; seen: boolean; mine: boolean; followed: boolean; biz: string | null; user: string; handle: string };
/* Stories by the same person or shop are shown together, oldest first. */
export function useGroups() {
  const { me, biz } = useApp(), st = useStories(), seen = useSeen().data, follows = useFollows().data;
  const groups = useMemo(() => {
    const m = new Map<string, Group>();
    for (const s of st.data ?? []) {
      const key = s.business_id ?? s.author_id, who = s.businesses ?? s.profiles;
      if (!who) continue;
      const g = m.get(key) ?? { key, name: who.name, pic: s.businesses ? s.businesses.logo_url : s.profiles!.avatar_url, color: s.businesses?.color ?? null, slides: [], seen: true, mine: s.author_id === me.id, followed: !!follows?.includes(key), biz: s.business_id, user: s.author_id, handle: s.businesses?.handle ?? s.profiles?.handle ?? '' };
      g.slides.push(s); if (!seen?.includes(s.id)) g.seen = false; m.set(key, g);
    }
    return [...m.values()].filter((g) => !biz || g.key === biz.id || !g.biz).sort((a, b) => Number(b.mine) - Number(a.mine) || Number(a.seen) - Number(b.seen) || Number(b.followed) - Number(a.followed) || +new Date(b.slides.at(-1)!.created_at) - +new Date(a.slides.at(-1)!.created_at));
  }, [st.data, seen, follows, me.id, biz]);
  return { groups, loading: !st.data, error: st.error, retry: st.mutate };
}
export const StoryPic = ({ s }: { s: Pick<Story, 'image_url' | 'art' | 'products' | 'businesses'> }) => s.image_url ? <Scene url={s.image_url} /> : s.art === 'product' && s.products ? s.products.images[0] ? <ProductPic p={s.products} /> : <Svg html={railSvg(s.products)} /> : s.art === 'shop' && s.businesses ? <Svg html={storefrontSvg(s.businesses.name, s.businesses.color)} /> : <Scene art={s.art} />;
export function PulseRow() {
  const { face } = useApp(), list = useGroups().groups.filter((g) => g.mine || g.followed || !g.biz);
  return <div className="pulses" role="group" aria-label="Stories"><Link className="pulse" href="/stories/new"><Avatar name={face.name} url={face.pic} color={face.color} c="lg"><i className="add"><Icon n="plus" s={14} /></i></Avatar><span>Add yours</span></Link>
    {list.map((g) => <Link key={g.key} href={`/story/${g.key}`} className={`pulse ${g.seen ? 'seen' : ''}`}><Avatar name={g.name} url={g.pic} color={g.color} c="lg ring" /><span>{g.mine ? 'Yours' : g.name.split(' ')[0]}</span></Link>)}</div>;
}
