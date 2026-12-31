import { describe, expect, it } from 'vitest';
import { amounts, bulkOffer, decide, type Item, type Neg, type Read, type Rules } from '@/lib/twin';
import { parseRead } from '@/lib/server/gemini';

const shirt: Item = { id: 'shirt', name: 'Cotton Shirt', price: 1000, floor: 850, stock: 64, sizes: ['M'], colors: [] };
const tote: Item = { ...shirt, id: 'tote', name: 'Tote', price: 450, floor: 380, stock: 0 };
const rules: Rules = { lang: 'auto', negotiate: true, bulk_qty: 10, discount: 10 };
const ask = (r: Partial<Read>, o: { rules?: Partial<Rules>; neg?: Neg; pid?: string | null; facts?: string; said?: string[]; items?: Item[] } = {}) =>
  decide({ language: 'en', intent: 'price', product_id: 'shirt', quantity: null, asked_price: null, wants_discount: false, reply: '', ...r }, { items: o.items ?? [shirt, tote], rules: { ...rules, ...o.rules }, neg: o.neg ?? null, pid: o.pid ?? null, facts: o.facts ?? '', said: o.said });
const open = (offer: number, qty = 10): Neg => ({ pid: 'shirt', qty, offer, status: 'offered' });

describe('prices', () => {
  it('gives the bulk price from the bulk quantity only', () => { expect(ask({ quantity: 10 }).neg?.offer).toBe(900); expect(ask({ quantity: 9 }).neg?.offer).toBe(1000); });
  it('stops at the lowest price even when the discount goes further', () => expect(bulkOffer(shirt, 20, { ...rules, discount: 50 })).toBe(850));
  it('takes a customer price between the lowest price and the offer', () => expect(ask({ quantity: 10, asked_price: 870 }).neg?.offer).toBe(870));
  it('answers a price that is too low with a counter offer, not the lowest price', () => { const p = ask({ quantity: 10, asked_price: 700 }); expect(p.neg?.offer).toBe(870); expect(p.text).toContain('870'); });
  it('bargains on one piece too, without asking how many', () => { const p = ask({ wants_discount: true }); expect(p.neg).toMatchObject({ qty: 1, offer: 920 }); expect(p.text).toContain('920'); });
  it('comes down step by step and then holds the lowest price', () => {
    const seen: number[] = [], said: string[] = []; let neg: Neg = null;
    for (let i = 0; i < 7; i++) { const p = ask({ wants_discount: true }, { neg, said }); neg = p.neg!; seen.push(neg!.offer); said.push(p.text); }
    expect(seen).toEqual([920, 880, 850, 850, 850, 850, 850]); for (let i = 1; i < said.length; i++) expect(said[i].replace(/[\d,]+/g, '#')).not.toBe(said[i - 1].replace(/[\d,]+/g, '#'));
  });
  it('keeps an offered price when they take more, not when they take fewer', () => { expect(ask({ quantity: 12 }, { neg: open(870) }).neg?.offer).toBe(870); expect(ask({ quantity: 3 }, { neg: open(870) }).neg?.offer).toBe(1000); });
  it('does not lower the price of someone who only asks for it', () => expect(ask({ quantity: 1 }).neg?.offer).toBe(1000));
  it('never charges more than the listed price', () => expect(ask({ quantity: 10, asked_price: 5000 }).neg!.offer).toBeLessThanOrEqual(1000));
  it('keeps prices fixed when negotiation is off', () => { const p = ask({ quantity: 50, asked_price: 850 }, { rules: { negotiate: false } }); expect(p.neg?.offer).toBe(1000); expect(p.text).toContain('1,000'); });
  it('never goes under the lowest price for any mix of inputs', () => {
    for (let i = 0; i < 20000; i++) {
      const R = (n: number) => Math.floor(Math.random() * n), price = 1 + R(5000), it = { ...shirt, price, floor: 1 + R(price), stock: R(200) };
      const neg: Neg = R(2) ? { pid: 'shirt', qty: 1 + R(60), offer: 1 + R(price * 2), status: R(2) ? 'offered' : 'accepted' } : null;
      const p = ask({ intent: (['price', 'accept', 'decline'] as const)[R(3)], quantity: R(4) ? R(80) - 5 : null, asked_price: R(3) ? R(price * 2) - 10 : null, wants_discount: !!R(2), language: (['en', 'ne', 'ne-latn'] as const)[R(3)] }, { items: [it], neg, rules: { negotiate: !!R(2), bulk_qty: 2 + R(40), discount: R(91) } });
      const shown = [p.neg?.offer, p.order?.unit].filter((x) => x !== undefined && x !== null) as number[];
      for (const u of shown) { expect(u).toBeGreaterThanOrEqual(it.floor); expect(u).toBeLessThanOrEqual(it.price); }
      if (p.order) expect(p.order.qty).toBeLessThanOrEqual(it.stock);
    }
  });
});
describe('orders', () => {
  it('is made only from the open offer', () => { expect(ask({ intent: 'accept' }, { neg: open(900) }).order).toEqual({ pid: 'shirt', qty: 10, unit: 900 }); expect(ask({ intent: 'accept' }).order).toBeUndefined(); });
  it('does not honour an old offer after the lowest price went up', () => expect(ask({ intent: 'accept' }, { neg: open(800) }).order).toBeUndefined());
  it('makes a new offer when the quantity changes on yes', () => { const p = ask({ intent: 'accept', quantity: 2 }, { neg: open(900) }); expect(p.order).toBeUndefined(); expect(p.neg).toMatchObject({ qty: 2, offer: 1000 }); });
  it('is not made when stock ran out', () => expect(ask({ intent: 'accept' }, { neg: open(900, 100) }).order).toBeUndefined());
  it('passes out-of-stock products to the owner', () => expect(ask({ product_id: 'tote', quantity: 1 }).kind).toBe('handoff'));
});
describe('text written by the AI', () => {
  it('is sent when it only repeats published amounts', () => expect(ask({ intent: 'answer', reply: 'Delivery costs NPR 120.' }, { facts: 'Delivery costs NPR 120' }).kind).toBe('answer'));
  it.each(['You can have it for NPR 700.', 'I will give you 30% off.', 'यो रु ५०० मा पाइन्छ।', '600 rupees is fine.'])('is held back when it invents an amount: %s', (reply) => { const p = ask({ intent: 'answer', reply }); expect(p.kind).toBe('handoff'); expect(p.text).not.toContain(reply); });
  it('is passed to the owner when the AI is unsure', () => expect(ask({ intent: 'unsure', reply: 'Maybe?' }).kind).toBe('handoff'));
  it('reads amounts in English and Nepali digits', () => { expect(amounts('NPR 1,200 and Rs. 50, रु ५००')).toEqual(expect.arrayContaining([1200, 50, 500])); });
  it('treats strange output as unsure', () => { expect(parseRead('{"intent":"hack","quantity":"9"}')).toMatchObject({ intent: 'unsure', quantity: null }); expect(() => parseRead('not json')).toThrow(); });
});
it('replies in the language of the customer or the one the owner chose', () => { expect(ask({ quantity: 10, language: 'ne' }).text).toMatch(/वटा/); expect(ask({ quantity: 10, language: 'ne' }, { rules: { lang: 'en' } }).text).toMatch(/taking 10/); });
