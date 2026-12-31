'use client';
import { useApp } from '@/components/app';
import { OrderCard } from '@/components/cards';
import { ChatList } from '@/components/chatlist';
import { Btn, Scene, Svg, sized } from '@/components/ui';
import { useOrders, useProducts } from '@/lib/data';
import { storefrontSvg } from '@/lib/art';

export default function Home() { return <main id="main" className="split"><div className="panes atlist"><ChatList /><Beside /></div></main>; }
/* A computer has room beside the list: the orders that wait for an answer, or one calm prompt. */
function Beside() {
  const { biz, me } = useApp(), wait = (useOrders(me.id, biz?.id ?? null).data ?? []).filter((o) => o.status === (biz ? 'awaiting' : 'offered')), products = useProducts(biz?.id).data ?? [];
  if (wait.length) return <section className="sidepane"><h2>{wait.length === 1 ? 'One order needs' : `${wait.length} orders need`} your answer</h2><div className="orders">{wait.map((o) => <OrderCard key={o.id} o={o} />)}</div></section>;
  return <section className="sidepane"><div className="calm"><div className="cpic">{biz ? biz.cover_url ? <img className="art" src={sized(biz.cover_url, 500)} alt="" /> : <Svg html={storefrontSvg(biz.name, biz.color, products)} /> : <Scene art="tea" wide />}</div><h2>Choose a chat to start</h2><p>{biz ? 'You are all caught up. New orders appear here first.' : 'Or see what friends and shops are sharing today.'}</p><div className="acts"><Btn go="/stories" i="circle-play">Open Stories</Btn><Btn go="/shop" c="ghost" i="store">{biz ? 'See products' : 'Look at shops'}</Btn></div></div></section>;
}
