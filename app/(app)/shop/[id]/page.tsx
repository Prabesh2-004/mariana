'use client';
import { use } from 'react';
import { ShopView } from '@/components/shop';
import { Btn, Empty, Page, Spin } from '@/components/ui';
import { useBiz } from '@/lib/data';
export default function Shop({ params }: { params: Promise<{ id: string }> }) {
  const { data, error } = useBiz(use(params).id);
  return data ? <ShopView b={data} /> : <Page title="Shop" back="/shop">{data === undefined && !error ? <Spin /> : <Empty i="store" title="Shop not found" text="It may have closed."><Btn go="/shop">See all shops</Btn></Empty>}</Page>;
}
