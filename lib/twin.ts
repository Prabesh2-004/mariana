/* The Twin's rules. Gemini reads the customer's message and says what they want.
   This file, not the AI, decides every price. The AI is never told the lowest price. */
import { list, npr } from './format';

export type Rules = { lang: 'auto' | 'en' | 'ne'; negotiate: boolean; bulk_qty: number; discount: number };
export type Item = { id: string; name: string; price: number; floor: number; stock: number; sizes: string[]; colors: { n: string }[] };
export type Neg = { pid: string; qty: number; offer: number; status: 'offered' | 'accepted' } | null;
export type Lang = 'en' | 'ne' | 'ne-latn';
export type Read = { language: Lang; intent: 'answer' | 'price' | 'accept' | 'decline' | 'unsure'; product_id: string | null; quantity: number | null; asked_price: number | null; wants_discount: boolean; reply: string };
export type Plan = { text: string; kind: 'answer' | 'offer' | 'order' | 'handoff'; what: string; basis: string; pid?: string; neg?: Neg; order?: { pid: string; qty: number; unit: number } };

export const enforceFloor = (price: number, p: Item) => Math.min(p.price, Math.max(p.floor, Math.round(price)));
export const bulkOffer = (p: Item, qty: number, r: Rules) => enforceFloor(qty >= r.bulk_qty ? p.price * (1 - r.discount / 100) : p.price, p);

/* The next price a shopkeeper would name: about half of the room that is left, rounded, then the lowest price. */
export function nextPrice(now: number, p: Item) {
  const step = p.price >= 1000 ? 10 : p.price >= 100 ? 5 : 1, next = Math.floor((now - (now - p.floor) / 2) / step) * step;
  return next - p.floor <= Math.max(step, p.price * 0.01) ? Math.min(now, p.floor) : next;
}

/* Several ways to say each thing, so a chat does not repeat itself. Prices are filled in here, never by the AI. */
const rs = (n: number) => 'Rs. ' + n.toLocaleString('en-IN');
const sum = (q: number, u: number, words: (t: string) => string) => (q > 1 ? words(rs(q * u)) : '');
type Lines = {
  quote: (q: number, u: number) => string[]; bulk: (q: number, u: number) => string[]; deal: (q: number, u: number) => string[]; counter: (q: number, u: number) => string[]; last: (q: number, u: number) => string[]; firm: (q: number, u: number) => string[];
  qty: (n: string) => string[]; which: () => string[]; order: () => string[]; decline: () => string[]; out: (n: string) => string[]; few: (n: string, s: number) => string[]; hand: () => string[];
};
const SAY: Record<Lang, Lines> = {
  en: {
    quote: (q, u) => q === 1 ? [`It's ${rs(u)}. Want me to put the order in?`, `That one's ${rs(u)}. Shall I note it down for you?`] : [`${rs(u)} each, so ${rs(q * u)} for ${q}. Want me to put the order in?`, `For ${q} it comes to ${rs(q * u)}, that's ${rs(u)} each. Shall I note it down?`],
    bulk: (q, u) => [`Since you're taking ${q}, I can do ${rs(u)} each. That's ${rs(q * u)} total. Sound good?`, `For ${q} pieces I'll give you ${rs(u)} each, ${rs(q * u)} in all. Shall I put it in?`],
    deal: (q, u) => [`Okay, ${rs(u)}${q > 1 ? ' each' : ''} works${sum(q, u, (t) => `, ${t} for ${q}`)}. Shall I put the order in?`, `Alright, let's do ${rs(u)}${q > 1 ? ' each' : ''}${sum(q, u, (t) => `, so ${t} total`)}. Should I note it down?`],
    counter: (q, u) => [`Hmm, that's a bit tough for me. I can do ${rs(u)}${q > 1 ? ' each' : ''} for you${sum(q, u, (t) => `, ${t} for ${q}`)}. What do you say?`, `Let me see... ${rs(u)}${q > 1 ? ' each' : ''}, okay?${sum(q, u, (t) => ` That makes it ${t} for ${q}.`)}`, `I'll come down a little more. ${rs(u)}${q > 1 ? ' each' : ''}${sum(q, u, (t) => `, ${t} in all`)}. Deal?`],
    last: (q, u) => [`${rs(u)}${q > 1 ? ' each' : ''} is the lowest I can go${sum(q, u, (t) => `, so ${t} for ${q}`)}. Shall I put it in for you?`, `I really can't go below ${rs(u)}${q > 1 ? ' each' : ''}, sorry. Want to take it at that?`],
    firm: (q, u) => [`Sorry, I can't bring this one down. It's ${rs(u)}${q > 1 ? ` each, ${rs(q * u)} for ${q}` : ''}. Would you still like it?`, `I wish I could, but ${rs(u)}${q > 1 ? ' each' : ''} is what I can do on this one. Shall I put it in?`],
    qty: (n) => [`Sure! How many of the ${n} do you want?`, `How many ${n} should I put down?`],
    which: () => ['Which one do you mean? Just send me the name.', 'Sorry, which item are you asking about?'],
    order: () => ["Great, thank you! Here's your order. We'll check it and confirm shortly.", "Perfect. I've put your order below, we'll confirm it soon."],
    decline: () => ['No worries at all. Just message if you change your mind.', "That's fine! I'm here if you need anything."],
    out: (n) => [`Ah sorry, the ${n} is sold out right now. I've passed it on that you're asking for it.`],
    few: (n, s) => [`I only have ${s} of the ${n} left right now. Would that be enough?`],
    hand: () => ["Let me check on that. We'll get back to you here.", "Good question, I need to check that one first. We'll message you here."],
  },
  ne: {
    quote: (q, u) => q === 1 ? [`यसको ${rs(u)} पर्छ। अर्डर राखिदिऊँ?`, `${rs(u)} हो। लिनुहुन्छ?`] : [`एउटाको ${rs(u)}, ${q} वटाको ${rs(q * u)} हुन्छ। अर्डर राखिदिऊँ?`, `${q} वटाको जम्मा ${rs(q * u)} पर्छ, एउटाको ${rs(u)}। लिनुहुन्छ?`],
    bulk: (q, u) => [`${q} वटा नै लिने भए एउटाको ${rs(u)} मा दिन्छु। जम्मा ${rs(q * u)}। हुन्छ?`, `${q} वटाको लागि ${rs(u)} लगाइदिन्छु, जम्मा ${rs(q * u)}। अर्डर राखिदिऊँ?`],
    deal: (q, u) => [`ल हुन्छ, ${rs(u)} मै दिन्छु।${sum(q, u, (t) => ` जम्मा ${t} भयो।`)} अर्डर राखिदिऊँ?`, `ठिक छ, ${rs(u)} मा मिलाइदिन्छु।${sum(q, u, (t) => ` ${q} वटाको ${t}।`)} राखिदिऊँ?`],
    counter: (q, u) => [`त्यति त अलि गाह्रो हुन्छ। तपाईंलाई ${rs(u)} मा दिन्छु।${sum(q, u, (t) => ` जम्मा ${t}।`)} हुन्छ?`, `ल, ${rs(u)} मा मिलाऊँ न।${sum(q, u, (t) => ` ${q} वटाको ${t} हुन्छ।`)} के भन्नुहुन्छ?`, `अझ अलि घटाइदिन्छु, ${rs(u)}।${sum(q, u, (t) => ` जम्मा ${t}।`)} मिल्छ?`],
    last: (q, u) => [`${rs(u)} भन्दा तल त मिल्दैन है।${sum(q, u, (t) => ` ${q} वटाको ${t} हुन्छ।`)} राखिदिऊँ?`, `अन्तिम ${rs(u)} हो, योभन्दा घटाउन सक्दिनँ। लिनुहुन्छ?`],
    firm: (q, u) => [`माफ गर्नुहोस्, यसमा घटाउन मिल्दैन। ${rs(u)} पर्छ।${sum(q, u, (t) => ` जम्मा ${t}।`)} लिनुहुन्छ?`, `यसमा त छुट मिल्दैन है, ${rs(u)} नै हो। राखिदिऊँ?`],
    qty: (n) => [`हुन्छ! ${n} कति वटा चाहियो?`, `${n} कति वटा राखिदिऊँ?`],
    which: () => ['कुन सामानको कुरा गर्नुभएको? नाम पठाइदिनुहोस् न।', 'कुन चाहिँ भन्नुभएको हो?'],
    order: () => ['धन्यवाद! अर्डर तल राखिदिएको छु। हामी हेरेर छिट्टै पक्का गर्छौँ।', 'ल हुन्छ, अर्डर तयार भयो। एकछिनमा पक्का गर्छौँ।'],
    decline: () => ['केही छैन। मन लाग्यो भने यहीँ लेख्नुहोस् है।', 'हुन्छ, केही चाहियो भने भन्नुहोस् है।'],
    out: (n) => [`माफ गर्नुहोस्, ${n} अहिले सकियो। तपाईंले खोज्नुभएको खबर गरिदिएको छु।`],
    few: (n, s) => [`${n} अहिले ${s} वटा मात्र बाँकी छ। त्यतिले पुग्छ?`],
    hand: () => ['एकछिन है, यो बुझेर यहीँ खबर गर्छौँ।', 'यो अलि बुझ्नुपर्छ। बुझेर यहीँ लेख्छौँ है।'],
  },
  'ne-latn': {
    quote: (q, u) => q === 1 ? [`Yesko ${rs(u)} parchha. Order rakhidiu?`, `${rs(u)} ho. Linuhunchha?`] : [`Euta ko ${rs(u)}, ${q} wota ko ${rs(q * u)} hunchha. Order rakhidiu?`, `${q} wota ko jamma ${rs(q * u)} parchha, euta ko ${rs(u)}. Linuhunchha?`],
    bulk: (q, u) => [`${q} wota nai line bhaye euta ko ${rs(u)} ma dinchhu. Jamma ${rs(q * u)}. Hunchha?`, `${q} wota ko lagi ${rs(u)} lagaidinchhu, jamma ${rs(q * u)}. Order rakhidiu?`],
    deal: (q, u) => [`La hunchha, ${rs(u)} mai dinchhu.${sum(q, u, (t) => ` Jamma ${t} bhayo.`)} Order rakhidiu?`, `Thik chha, ${rs(u)} ma milaidinchhu.${sum(q, u, (t) => ` ${q} wota ko ${t}.`)} Rakhidiu?`],
    counter: (q, u) => [`Tyati ta ali garo hunchha. Tapai lai ${rs(u)} ma dinchhu.${sum(q, u, (t) => ` Jamma ${t}.`)} Hunchha?`, `La, ${rs(u)} ma milau na.${sum(q, u, (t) => ` ${q} wota ko ${t} hunchha.`)} Ke bhannuhunchha?`, `Ajhai ali ghataidinchhu, ${rs(u)}.${sum(q, u, (t) => ` Jamma ${t}.`)} Milchha?`],
    last: (q, u) => [`${rs(u)} bhanda tala ta mildaina hai.${sum(q, u, (t) => ` ${q} wota ko ${t} hunchha.`)} Rakhidiu?`, `Last ${rs(u)} ho, yo bhanda ghatauna sakdina. Linuhunchha?`],
    firm: (q, u) => [`Sorry hai, yesma ghatauna mildaina. ${rs(u)} parchha.${sum(q, u, (t) => ` Jamma ${t}.`)} Linuhunchha?`, `Yesma ta discount mildaina hai, ${rs(u)} nai ho. Rakhidiu?`],
    qty: (n) => [`Hunchha! ${n} kati wota chahiyo?`, `${n} kati wota rakhidiu?`],
    which: () => ['Kun saman ko kura garnubhayeko? Naam pathaidinus na.', 'Kun chahi bhannubhayeko ho?'],
    order: () => ['Dhanyabad! Order tala rakhidiyeko chhu. Hami herera chhittai confirm garchhau.', 'La hunchha, order tayar bhayo. Ekchhin ma confirm garchhau.'],
    decline: () => ['Kehi chhaina. Man lagyo bhane yahi lekhnus hai.', 'Hunchha, kehi chahiyo bhane bhannus hai.'],
    out: (n) => [`Sorry hai, ${n} ahile sakiyo. Tapai le khojnubhayeko khabar garidiyeko chhu.`],
    few: (n, s) => [`${n} ahile ${s} wota matra baki chha. Tyati le pugchha?`],
    hand: () => ['Ekchhin hai, yo bujhera yahi khabar garchhau.', 'Yo ali bujhnuparchha. Bujhera yahi lekhchhau hai.'],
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

export function decide(read: Read, ctx: { items: Item[]; rules: Rules; neg: Neg; pid: string | null; facts: string; said?: string[] }): Plan {
  const { items, rules, neg } = ctx;
  const lang: Lang = rules.lang === 'auto' ? read.language : rules.lang, say = SAY[lang];
  // Pick the wording the shop has not used, or used longest ago. Only the words count, not the prices in them.
  const bare = (t: string) => t.replace(/[\d,]+/g, '#'), said = (ctx.said ?? []).map(bare);
  const one = (all: string[]) => all.reduce((a, b) => (said.lastIndexOf(bare(b)) < said.lastIndexOf(bare(a)) ? b : a));
  const p = items.find((x) => x.id === read.product_id) ?? items.find((x) => x.id === (neg?.pid ?? ctx.pid)) ?? null;
  const open = neg && neg.status === 'offered' && p && neg.pid === p.id ? neg : null;
  const hand = (basis: string): Plan => ({ text: one(say.hand()), kind: 'handoff', what: 'Passed a question to you', basis, pid: p?.id });
  const qty = read.quantity && Number.isInteger(read.quantity) && read.quantity > 0 && read.quantity <= 9999 ? read.quantity : null;
  const ask = read.asked_price && read.asked_price > 0 ? Math.round(read.asked_price) : null;

  const offer = (it: Item, q: number, unit: number, words: Lines['quote']): Plan => {
    const u = enforceFloor(unit, it);
    return {
      text: one(words(q, u)), kind: 'offer', what: `Offered ${npr(u)} for ${plural(q)}`, pid: it.id,
      neg: { pid: it.id, qty: q, offer: u, status: 'offered' },
      basis: `Listed price ${npr(it.price)}. ${rules.negotiate ? `${rules.discount}% off from ${rules.bulk_qty} pieces. ` : 'Price offers are off. '}${npr(u)} is ${u === it.floor ? 'at' : 'above'} your ${npr(it.floor)} lowest price.`,
    };
  };

  if (read.intent === 'accept') {
    // Accepting only counts for the offer on the table, in the same quantity, and only if it still fits today's rules.
    if (!open || !p) { if (!p || !qty) return p ? { text: one(say.qty(p.name)), kind: 'answer', what: 'Asked for a quantity', basis: 'No open offer', pid: p.id } : { text: one(say.which()), kind: 'answer', what: 'Asked which product', basis: 'No open offer' }; }
    else if (!qty || qty === open.qty) {
      if (open.qty > p.stock) return { text: one(p.stock ? say.few(p.name, p.stock) : say.out(p.name)), kind: 'handoff', what: 'Stock ran short before the order', basis: `Only ${p.stock} in stock`, pid: p.id, neg: null };
      if (enforceFloor(open.offer, p) === open.offer) return { text: one(say.order()), kind: 'order', what: `Prepared an order for ${plural(open.qty)}`, basis: `Customer accepted ${npr(open.offer)} each. Waiting for you to confirm.`, pid: p.id, neg: { ...open, status: 'accepted' }, order: { pid: p.id, qty: open.qty, unit: open.offer } };
    }
  }
  if (read.intent === 'decline' && open) return { text: one(say.decline()), kind: 'answer', what: 'Customer declined the offer', basis: 'Offer closed', pid: p?.id, neg: null };

  if (read.intent === 'price' || read.intent === 'accept') {
    if (!p) return { text: one(say.which()), kind: 'answer', what: 'Asked which product', basis: 'No product in the chat yet' };
    if (!p.stock) return { text: one(say.out(p.name)), kind: 'handoff', what: `Out of stock: ${p.name}`, basis: 'Stock is 0', pid: p.id };
    const haggle = read.intent === 'price' && (read.wants_discount || (ask !== null && ask < p.price));
    const q = qty ?? open?.qty ?? (haggle ? 1 : null); // "any discount?" gets a price, not a question back
    if (!q) return { text: one(say.qty(p.name)), kind: 'answer', what: 'Asked for a quantity', basis: 'A price needs a quantity', pid: p.id };
    if (q > p.stock) return { text: one(say.few(p.name, p.stock)), kind: 'answer', what: `Asked for ${q}, only ${p.stock} in stock`, basis: 'Shop stock', pid: p.id };
    if (!rules.negotiate) return offer(p, q, p.price, haggle ? say.firm : say.quote);

    // Bargaining goes down in steps, for any quantity, and stops at the owner's lowest price.
    // A price already offered still stands when they take the same number or more.
    const first = bulkOffer(p, q, rules), now = enforceFloor(open && q >= open.qty ? Math.min(open.offer, first) : first, p);
    const standing = now >= p.price ? say.quote : q >= rules.bulk_qty ? say.bulk : say.deal;
    if (!haggle) return offer(p, q, now, standing);
    if (ask !== null && ask >= now) return offer(p, q, now, say.deal);
    if (ask === null && now < p.price && (!open || open.qty !== q)) return offer(p, q, now, standing); // the bulk price is the first discount
    if (now <= p.floor) return offer(p, q, now, p.floor === p.price ? say.firm : say.last);
    const next = nextPrice(now, p);
    if (ask !== null && ask >= next) return offer(p, q, ask, say.deal);
    // "That is tough" only makes sense after they name a price.
    return offer(p, q, next, next <= p.floor ? say.last : ask === null ? (a, b) => say.counter(a, b).slice(1) : say.counter);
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
