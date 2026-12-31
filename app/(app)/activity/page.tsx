'use client';
import { useState } from 'react';
import { useApp } from '@/components/app';
import { ActRow } from '@/components/activity';
import { Chips, Empty, Page, Spin } from '@/components/ui';
import { useActivity } from '@/lib/data';
const M: Record<string, string> = { All: '', Answers: 'answer', Offers: 'offer', Orders: 'order', 'Passed to you': 'handoff' };
export default function Act() {
  const { biz } = useApp(), { data } = useActivity(biz?.id ?? null), [f, setF] = useState('All'), l = (data ?? []).filter((a) => f === 'All' || a.kind === M[f]);
  return <Page title="Twin activity" sub="Everything the Twin did, and what it was based on." back="/twin"><Chips items={Object.keys(M)} on={f} set={setF} />{biz && !data ? <Spin /> : <div className="card list">{l.map((a) => <ActRow key={a.id} a={a} />)}{!l.length && <Empty i="history" title="Nothing here yet" text="Activity appears as customers write in." />}</div>}</Page>;
}
