import 'server-only';
import { admin } from './db';
import { must, notify } from './act';
import { readMessage, TwinBusy } from './gemini';
import { decide, factSheet, type Item, type Neg, type Plan, type Rules } from '../twin';

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function shopFacts(businessId: string) {
  const [b, shops, faqs, prods, rules, set] = await Promise.all([
    admin.from('businesses').select('*').eq('id', businessId).single(),
    admin.from('shops').select('name,address,phone').eq('business_id', businessId),
    admin.from('faqs').select('q,a').eq('business_id', businessId).limit(60),
    admin.from('products').select('id,name,price,stock,sizes,colors').eq('business_id', businessId).eq('archived', false).limit(120),
    admin.from('product_rules').select('product_id,floor,products!inner(business_id)').eq('products.business_id', businessId),
    admin.from('twin_settings').select('*').eq('business_id', businessId).single(),
  ]);
  const floor = new Map(must(rules).map((r) => [r.product_id, r.floor]));
  const items: Item[] = must(prods).map((p) => ({ ...p, floor: Math.min(p.price, floor.get(p.id) ?? p.price) }));
  return { biz: must(b), items, rules: must(set) as Rules, ...factSheet(must(b), must(shops), must(faqs), items) };
}

/* Runs after a customer's message is saved. Only business chats ever reach this function. */
export async function runTwin(convId: string, messageId: string) {
  await wait(1200); // people often send two or three short messages in a row
  const { data: c } = await admin.from('conversations').select('*, businesses(id,owner_id,twin_on,twin_auto)').eq('id', convId).single();
  if (!c || c.kind !== 'shop' || c.twin_for !== messageId) return;
  const biz = c.businesses as { id: string; owner_id: string; twin_on: boolean; twin_auto: boolean } | null;
  if (!biz?.twin_on || c.twin_paused) return void stop(convId, messageId);

  let ask = '', plan: Plan;
  try {
    const day = new Date().toISOString().slice(0, 10), max = Number(process.env.TWIN_DAILY_LIMIT) || 100;
    const [recent, over, f] = await Promise.all([
      admin.from('messages').select('from_shop,twin,kind,text,data').eq('conv_id', convId).neq('kind', 'sys').order('created_at', { ascending: false }).limit(12),
      admin.rpc('hit_limit', { k: `twin:${biz.id}:${day}`, max_hits: max, secs: 86400 }),
      shopFacts(biz.id),
    ]);
    const last = must(recent).reverse();
    ask = last.filter((m) => !m.from_shop && m.text).at(-1)?.text ?? '';
    if (must(over)) throw new TwinBusy(`Today's limit of ${max} AI replies is used up`);
    const neg = c.neg as Neg;
    const read = await readMessage({
      sheet: f.sheet, lang: f.rules.lang,
      offer: neg?.status === 'offered' ? { product_id: neg.pid, quantity: neg.qty, price_each_npr: neg.offer } : null,
      chat: last.map((m) => ({ from: m.from_shop ? (m.twin ? 'you' : 'shop owner') : 'customer', text: m.kind === 'product' ? `(shared product ${m.data?.pid})` : m.kind === 'order' ? '(order summary)' : m.text || `(${m.kind})` })),
    });
    plan = decide(read, { items: f.items, rules: f.rules, neg, pid: c.product_id, facts: f.facts, said: last.filter((m) => m.from_shop && m.text).slice(-6).map((m) => m.text as string) });
  } catch (e) {
    if (!(e instanceof TwinBusy)) console.error(e);
    plan = { text: '', kind: 'handoff', what: 'Could not answer, so it is waiting for you', basis: e instanceof TwinBusy ? e.message : 'Something went wrong' };
  }

  // Claim the reply. If the customer wrote again, or the owner stepped in, this one is dropped.
  const mine = must(await admin.from('conversations').update({ twin_for: null }).eq('id', convId).eq('twin_for', messageId).eq('twin_paused', false).select('id'));
  if (!mine.length) return;
  if (!plan.text) return waitForOwner(convId, biz, plan, ask);
  if (!biz.twin_auto) {
    must(await admin.from('twin_drafts').upsert({ conv_id: convId, ask, reply: plan.text, plan, created_at: new Date().toISOString() }).select('conv_id'));
    return notify('messages', [{ user_id: biz.owner_id, business_id: biz.id, icon: 'bot', text: 'Your Twin wrote a draft reply for you to check', href: `/chat/${convId}` }]);
  }
  await deliver(convId, plan, ask);
}
const stop = (convId: string, messageId: string) => admin.from('conversations').update({ twin_for: null }).eq('id', convId).eq('twin_for', messageId);

async function waitForOwner(convId: string, biz: { id: string; owner_id: string }, plan: Plan, ask: string) {
  must(await admin.from('messages').insert({ conv_id: convId, kind: 'sys', from_shop: true, text: 'The shop has your message and will reply here soon.' }).select('id'));
  must(await admin.from('twin_activity').insert({ business_id: biz.id, conv_id: convId, kind: 'handoff', what: plan.what, ask, reply: '', basis: plan.basis }).select('id'));
  await notify('messages', [{ user_id: biz.owner_id, business_id: biz.id, icon: 'bot', text: `Your Twin could not answer a customer. ${plan.basis}.`, href: `/chat/${convId}` }]);
}

/* Send a plan, from the Twin itself or from a draft the owner approved. */
export async function deliver(convId: string, plan: Plan, ask: string) {
  const c = must(await admin.from('conversations').select('*, businesses!inner(id,owner_id,name)').eq('id', convId).single());
  const biz = c.businesses as { id: string; owner_id: string; name: string };
  const { data: who } = await admin.from('profiles').select('name').eq('id', c.customer_id).single();
  let order: { id: string; code: string } | null = null;
  if (plan.order) {
    const { data, error } = await admin.rpc('create_order', { c: convId, pid: plan.order.pid, n: plan.order.qty, price: plan.order.unit, st: 'awaiting' });
    if (error) { console.error(error.message); return waitForOwner(convId, biz, { ...plan, what: 'Could not prepare the order', basis: 'Stock or price changed in the meantime' }, ask); }
    order = data;
  }
  const patch: Record<string, unknown> = {};
  if (plan.pid) { patch.product_id = plan.pid; if (plan.pid !== c.product_id) patch.variant = null; }
  if ('neg' in plan) patch.neg = plan.neg;
  if (Object.keys(patch).length) await admin.from('conversations').update(patch).eq('id', convId);
  const msg = must(await admin.from('messages').insert({ conv_id: convId, from_shop: true, twin: true, text: plan.text }).select('id').single());
  if (order) must(await admin.from('messages').insert({ conv_id: convId, from_shop: true, twin: true, kind: 'order', data: { oid: order.id } }).select('id'));
  must(await admin.from('twin_activity').insert({ business_id: biz.id, conv_id: convId, message_id: msg.id, kind: plan.kind, what: plan.what, ask, reply: plan.text, basis: plan.basis }).select('id'));
  if (order) await notify('orders', [{ user_id: biz.owner_id, business_id: biz.id, icon: 'package', text: `Order ${order.code} from ${who?.name ?? 'a customer'} needs your confirmation`, href: `/chat/${convId}` }]);
  else if (plan.kind === 'handoff') await notify('messages', [{ user_id: biz.owner_id, business_id: biz.id, icon: 'bot', text: `Your Twin passed a question from ${who?.name ?? 'a customer'} to you`, href: `/chat/${convId}` }]);
}
