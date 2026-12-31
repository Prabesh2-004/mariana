'use client';
import Link from 'next/link';
import { useApp } from '@/components/app';
import { StoryPic, useGroups } from '@/components/pulse';
import { Avatar, Btn, Empty, Failed, Icon, Page, Spin } from '@/components/ui';
import { ago, npr } from '@/lib/format';
export default function Stories() {
  const { T, biz } = useApp(), { groups, loading, error, retry } = useGroups();
  return <Page title={T('Stories')} sub={biz ? 'What your followers see, and what people you know are sharing.' : 'Short updates from friends and shops. They disappear after 24 hours.'} right={<Btn i="plus" go="/stories/new">{biz ? 'Post to Stories' : 'Add to Stories'}</Btn>}>
    {loading ? error ? <Failed retry={() => retry()} /> : <Spin /> : groups.length ? <div className="stories">{groups.map((g) => { const s = g.slides.at(-1)!; return <Link key={g.key} href={`/story/${g.key}`} className={`scard ${g.seen ? 'seen' : ''}`}><StoryPic s={s} /><span className="shead"><Avatar name={g.name} url={g.pic} color={g.color} c="sm ring" /><span><b>{g.name}</b><small>{ago(s.created_at)}</small></span></span><span className="scap">{s.text}{s.products && <em><Icon n="tag" s={14} /> {npr(s.products.price)}</em>}</span></Link>; })}</div>
      : <Empty i="circle-play" title="Nothing new right now" text="Stories from people you chat with and from shops show up here for a day." />}</Page>;
}
