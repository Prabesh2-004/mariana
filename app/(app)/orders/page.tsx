'use client';
import { useState } from 'react';
import { useApp } from '@/components/app';
import { OrderCard } from '@/components/cards';
import { Avatar, Btn, Chips, Empty, Failed, Page, Spin } from '@/components/ui';
import { useOrders } from '@/lib/data';
import { when } from '@/lib/format';
const M: Record<string, string[]> = { All: [], Waiting: ['awaiting', 'offered'], Confirmed: ['confirmed'], Declined: ['rejected'] };
export default function Orders() {
  const { biz, me, T } = useApp(), { data, error, mutate } = useOrders(me.id, biz?.id ?? null), [f, setF] = useState('All'), l = (data ?? []).filter((o) => f === 'All' || M[f].includes(o.status));
  return <Page title={T(biz ? 'Orders' : 'My orders')} sub={biz ? 'Your Twin can prepare orders. You decide.' : 'Orders you agreed with shops in chat.'}><Chips items={Object.keys(M)} on={f} set={setF} />
    {!data ? error ? <Failed retry={() => mutate()} /> : <Spin /> : <div className="orders">{l.map((o) => <div key={o.id}><p className="ofrom"><Avatar name={biz ? o.customer_name : o.businesses?.name ?? ''} url={biz ? null : o.businesses?.logo_url} color={biz ? null : o.businesses?.color} c="sm" /><span><b>{biz ? o.customer_name : o.businesses?.name}</b><small>{when(o.created_at)}</small></span></p><OrderCard o={o} /></div>)}{!l.length && <Empty i="package" title="No orders here" text={biz ? 'Orders with this status will show up here.' : 'Ask a shop about a product to get started.'}>{!biz && <Btn c="small" go="/shop">See shops</Btn>}</Empty>}</div>}</Page>;
}
