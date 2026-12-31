/* A stand-in for Gemini, for local tests only. It answers in the same shape with simple rules. */
import { createServer } from 'node:http';
const log = [];
createServer((q, s) => {
  if (q.method === 'GET') return s.end(JSON.stringify(log));
  let b = ''; q.on('data', (c) => (b += c)); q.on('end', () => {
    const r = JSON.parse(b), x = JSON.parse(r.contents[0].parts[0].text), t = x.CHAT.filter((m) => m.from === 'customer' && !m.text.startsWith('(')).at(-1)?.text ?? ''; log.push(x);
    if (/quota/i.test(t)) { s.statusCode = 429; return s.end('{}'); }
    const n = [...t.matchAll(/\d+/g)].map((m) => +m[0]), a = { language: /[ऀ-ॿ]/.test(t) ? 'ne' : 'en', intent: 'unsure', product_id: null, quantity: null, asked_price: null, wants_discount: /discount|better|less/i.test(t), reply: '' };
    if (/^yes/i.test(t)) a.intent = 'accept'; else if (/deliver/i.test(t)) { a.intent = 'answer'; a.reply = x.SHOP.owner_answers.find((f) => /deliver/i.test(f.question))?.answer ?? 'Delivery is NPR 5.'; }
    else if (/lie/i.test(t)) { a.intent = 'answer'; a.reply = 'Sure, NPR 1 each!'; } else if (n.length || /discount|price|better|less/i.test(t)) { a.intent = 'price'; a.quantity = n.find((v) => v < 100) ?? null; a.asked_price = n.find((v) => v >= 100) ?? null; }
    s.setHeader('content-type', 'application/json'); s.end(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(a) }] } }] }));
  });
}).listen(4010, '127.0.0.1', () => console.log('fake Gemini on 4010'));
