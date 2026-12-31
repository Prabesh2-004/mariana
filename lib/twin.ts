/* The Twin's rules. Gemini reads the customer's message and says what they want.
   This file, not the AI, decides every price. The AI is never told the lowest price. */
import { list, npr } from './format';

export type Rules = { lang: 'auto' | 'en' | 'ne'; negotiate: boolean; bulk_qty: number; discount: number };
export type Item = { id: string; name: string; price: number; floor: number; stock: number; sizes: string[]; colors: { n: string }[] };
export type Neg = { pid: string; qty: number; offer: number; status: 'offered' | 'accepted' } | null;
export type Lang = 'en' | 'ne' | 'ne-latn';
export type Read = { language: Lang; intent: 'answer' | 'price' | 'accept' | 'decline' | 'unsure'; product_id: string | null; quantity: number | null; asked_price: number | null; reply: string };
export type Plan = { text: string; kind: 'answer' | 'offer' | 'order' | 'handoff'; what: string; basis: string; pid?: string; neg?: Neg; order?: { pid: string; qty: number; unit: number } };

export const enforceFloor = (price: number, p: Item) => Math.min(p.price, Math.max(p.floor, Math.round(price)));
export const bulkOffer = (p: Item, qty: number, r: Rules) => enforceFloor(qty >= r.bulk_qty ? p.price * (1 - r.discount / 100) : p.price, p);

const SAY = {
  en: {
    offer: (q: number, u: number, bulk: number, cut: boolean) => cut ? `For ${q} pieces I can offer ${npr(u)} each. The total would be ${npr(q * u)}. Shall I prepare the order?` : `${q === 1 ? 'One piece is' : `${q} pieces are`} ${npr(u)}${q === 1 ? '' : ` each, ${npr(q * u)} in total`}.${q < bulk ? ` The bulk price starts at ${bulk} pieces.` : ''} Shall I prepare the order?`,
    yes: (q: number, u: number) => `I can do ${npr(u)} each for ${q} ${q === 1 ? 'piece' : 'pieces'}. The total would be ${npr(q * u)}. Shall I prepare the order?`,
    best: (a: number, q: number, u: number) => `I cannot go to ${npr(a)}. My best price is ${npr(u)} each, ${npr(q * u)} for ${q} ${q === 1 ? 'piece' : 'pieces'}. Would you like to go ahead?`,
    qty: (n: string) => `How many pieces of the ${n} do you need? I will check the price for you.`,
    which: () => 'Which product do you mean? Tell me its name, or open it in the shop and choose Inquire Now.',
    fixed: (n: string, u: number) => `Our prices are fixed. The ${n} is ${npr(u)} each. Shall I prepare an order?`,
    order: () => 'Thank you! Here is your order summary. The shop owner will check it and confirm.',
    decline: () => 'No problem. Write here any time if you change your mind.',
    out: (n: string) => `The ${n} is out of stock right now. I have told the shop owner that you are interested.`,
    few: (n: string, s: number) => `We have ${s} of the ${n} in stock right now. Would you like a smaller quantity?`,
    hand: () => 'I am not sure about that one, so I have passed your question to the shop owner.',
  },
  ne: {
    offer: (q: number, u: number) => `${q} वटाको लागि प्रति वटा ${npr(u)} पर्छ। जम्मा ${npr(q * u)} हुन्छ। अर्डर तयार गरौँ?`,
    yes: (q: number, u: number) => `${q} वटाको लागि प्रति वटा ${npr(u)} मा दिन सक्छु। जम्मा ${npr(q * u)} हुन्छ। अर्डर तयार गरौँ?`,
    best: (a: number, q: number, u: number) => `${npr(a)} मा दिन मिल्दैन। सबैभन्दा राम्रो मूल्य प्रति वटा ${npr(u)} हो, ${q} वटाको जम्मा ${npr(q * u)}। अगाडि बढौँ?`,
    qty: (n: string) => `${n} कति वटा चाहिन्छ भन्नुहोस्, म मूल्य हेरिदिन्छु।`,
    which: () => 'कुन सामानको कुरा गर्नुभएको हो? कृपया नाम भन्नुहोस्।',
    fixed: (n: string, u: number) => `हाम्रो मूल्य निश्चित छ। ${n} प्रति वटा ${npr(u)} पर्छ। अर्डर तयार गरौँ?`,
    order: () => 'धन्यवाद! अर्डरको विवरण तयार छ। पसलले हेरेर पुष्टि गर्नेछ।',
    decline: () => 'केही छैन। मन बदलिए यहीँ लेख्नुहोस्।',
    out: (n: string) => `${n} अहिले सकिएको छ। पसललाई खबर गरेको छु।`,
    few: (n: string, s: number) => `${n} अहिले ${s} वटा मात्र स्टकमा छ। कम सङ्ख्यामा हेरौँ?`,
    hand: () => 'यसबारे म पक्का छैन, त्यसैले पसललाई पठाएको छु।',
  },
  'ne-latn': {
    offer: (q: number, u: number) => `${q} wota ko lagi prati wota ${npr(u)} parchha. Jamma ${npr(q * u)} hunchha. Order tayar garau?`,
    yes: (q: number, u: number) => `${q} wota ko lagi prati wota ${npr(u)} ma dina sakchhu. Jamma ${npr(q * u)} hunchha. Order tayar garau?`,
    best: (a: number, q: number, u: number) => `${npr(a)} ma dina mildaina. Sabai bhanda ramro mulya prati wota ${npr(u)} ho, ${q} wota ko jamma ${npr(q * u)}. Agadi badhau?`,
    qty: (n: string) => `${n} kati wota chahinchha? Ma mulya heridinchhu.`,
    which: () => 'Kun saman ko kura garnubhayeko ho? Kripaya naam bhannuhos.',
    fixed: (n: string, u: number) => `Hamro mulya fixed chha. ${n} prati wota ${npr(u)} parchha. Order tayar garau?`,
    order: () => 'Dhanyabad! Order ko bibaran tayar chha. Pasal le herera confirm garnechha.',
    decline: () => 'Kehi chhaina. Man badliyo bhane yahi lekhnuhos.',
    out: (n: string) => `${n} ahile sakiyeko chha. Pasal lai khabar gareko chhu.`,
    few: (n: string, s: number) => `${n} ahile ${s} wota matra stock ma chha. Kam quantity ma herau?`,
    hand: () => 'Yasbare ma pakka chhaina, tyasaile pasal lai pathayeko chhu.',
  },
};

const digits = (t: string) => t.replace(/[०-९]/g, (d) => String('०१२३४५६७८९'.indexOf(d))).replace(/(\d),(?=\d)/g, '$1');
/* Every amount of money and every percentage named in a text. */
export function amounts(t: string): number[] {
  const s = digits(t).toLowerCase(), out: number[] = [];
  for (const m of s.matchAll(/(?:npr|rs\.?|रु\.?|₹|\$)\s*(\d+)/g)) out.push(+m[1]);
  for (const m of s.matchAll(/(\d+)\s*(?:npr|rs\b|rupees?|rupaiya|rupiya|रुपैयाँ|रुपियाँ|\/-|%|percent|प्रतिशत)/g)) out.push(+m[1]);
  return out;
}

export function decide(read: Read, ctx: { items: Item[]; rules: Rules; neg: Neg; pid: string | null; facts: string }): Plan {
  const { items, rules, neg } = ctx;
  const lang: Lang = rules.lang === 'auto' ? read.language : rules.lang, say = SAY[lang] as typeof SAY.en;
  const p = items.find((x) => x.id === read.product_id) ?? items.find((x) => x.id === (neg?.pid ?? ctx.pid)) ?? null;
  const open = neg && neg.status === 'offered' && p && neg.pid === p.id ? neg : null;
  const hand = (basis: string, text = say.hand()): Plan => ({ text, kind: 'handoff', what: 'Passed a question to you', basis, pid: p?.id });
  const qty = read.quantity && Number.isInteger(read.quantity) && read.quantity > 0 && read.quantity <= 9999 ? read.quantity : null;
  const ask = read.asked_price && read.asked_price > 0 ? Math.round(read.asked_price) : null;

  const offer = (it: Item, q: number, unit: number, words?: (u: number) => string): Plan => {
    const u = enforceFloor(unit, it);
    return {
      text: words ? words(u) : say.offer(q, u, rules.negotiate ? rules.bulk_qty : 0, u < it.price), kind: 'offer', what: `Offered ${npr(u)} for ${q} ${q === 1 ? 'piece' : 'pieces'}`, pid: it.id,
      neg: { pid: it.id, qty: q, offer: u, status: 'offered' },
      basis: `Listed price ${npr(it.price)}. ${rules.negotiate ? `${rules.discount}% off from ${rules.bulk_qty} pieces. ` : 'Prices are fixed. '}${npr(u)} is ${u === it.floor ? 'at' : 'above'} your ${npr(it.floor)} lowest price.`,
    };
  };

  if (read.intent === 'accept') {
    // Accepting only counts for the offer on the table, in the same quantity, and only if it still fits today's rules.
    if (!open || !p) { if (!p || !qty) return p ? { text: say.qty(p.name), kind: 'answer', what: 'Asked for a quantity', basis: 'No open offer', pid: p.id } : { text: say.which(), kind: 'answer', what: 'Asked which product', basis: 'No open offer' }; }
    else if (!qty || qty === open.qty) {
      if (open.qty > p.stock) return { text: p.stock ? say.few(p.name, p.stock) : say.out(p.name), kind: 'handoff', what: 'Stock ran short before the order', basis: `Only ${p.stock} in stock`, pid: p.id, neg: null };
      if (enforceFloor(open.offer, p) === open.offer) return { text: say.order(), kind: 'order', what: `Prepared an order for ${plural(open.qty)}`, basis: `Customer accepted ${npr(open.offer)} each. Waiting for you to confirm.`, pid: p.id, neg: { ...open, status: 'accepted' }, order: { pid: p.id, qty: open.qty, unit: open.offer } };
    }
  }
  if (read.intent === 'decline' && open) return { text: say.decline(), kind: 'answer', what: 'Customer declined the offer', basis: 'Offer closed', pid: p?.id, neg: null };

  if (read.intent === 'price' || read.intent === 'accept') {
    if (!p) return { text: say.which(), kind: 'answer', what: 'Asked which product', basis: 'No product in the chat yet' };
    if (!p.stock) return { text: say.out(p.name), kind: 'handoff', what: `Out of stock: ${p.name}`, basis: 'Stock is 0', pid: p.id };
    const q = qty ?? open?.qty ?? null;
    if (!q) return { text: say.qty(p.name), kind: 'answer', what: 'Asked for a quantity', basis: 'A price needs a quantity', pid: p.id };
    if (q > p.stock) return { text: say.few(p.name, p.stock), kind: 'answer', what: `Asked for ${q}, only ${p.stock} in stock`, basis: 'Shop stock', pid: p.id };
    if (!rules.negotiate) return offer(p, q, p.price, ask !== null && ask < p.price ? (u) => say.fixed(p.name, u) : undefined);
    const first = bulkOffer(p, q, rules), low = q >= rules.bulk_qty ? p.floor : p.price;
    const now = open && open.qty === q ? Math.min(open.offer, first) : first;
    if (ask === null) return offer(p, q, now);
    if (ask >= now) return offer(p, q, now, (u) => say.yes(q, u));
    return ask >= low ? offer(p, q, ask, (u) => say.yes(q, u)) : offer(p, q, low, (u) => say.best(ask, q, u));
  }

  const reply = read.reply.trim();
  if (read.intent !== 'answer' && read.intent !== 'decline' || reply.length < 2 || reply.length > 800) return hand('The answer is not in your shop information');
  // The AI wrote this text, so it may only repeat amounts the shop has already published.
  const known = new Set([...items.map((x) => x.price), ...amounts(ctx.facts), ...(open ? [open.offer, open.offer * open.qty] : [])]);
  const odd = amounts(reply).find((n) => !known.has(n));
  if (odd !== undefined) return hand(`The AI wrote an amount you never set (${odd}), so it was not sent`);
  return { text: reply, kind: 'answer', what: 'Answered a question', basis: p ? `Your shop information and ${p.name}` : 'Your shop information', pid: p?.id };
}
const plural = (n: number) => `${n} ${n === 1 ? 'piece' : 'pieces'}`;

/* What the owner publishes, as the only facts the AI may use. */
export function factSheet(b: { name: string; category: string; bio: string; hours: string }, shops: { name: string; address: string; phone: string }[], faqs: { q: string; a: string }[], items: Item[]) {
  const facts = [b.bio, b.hours, ...faqs.map((f) => `${f.q} ${f.a}`)].join('\n');
  const sheet = {
    business: { name: b.name, category: b.category, about: b.bio, opening_hours: b.hours || 'not given' },
    shops: shops.map((s) => ({ name: s.name, address: s.address, phone: s.phone || 'not given' })),
    owner_answers: faqs.map((f) => ({ question: f.q, answer: f.a })),
    products: items.map((p) => ({ id: p.id, name: p.name, listed_price_npr: p.price, in_stock: p.stock, sizes: list(p.sizes), colours: list(p.colors.map((c) => c.n)) })),
  };
  return { facts, sheet };
}
