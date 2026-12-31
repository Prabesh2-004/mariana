/* Adds the sample shop from the prototype to one account, plus three starter Hubs.
   Usage: npm run seed -- you@example.com   (sign up in the app with that email first) */
import { readFileSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';

const email = process.argv[2]?.trim().toLowerCase();
const stop = (m) => { console.error(m); process.exit(1); };
if (!email) stop('Add the email you signed up with: npm run seed -- you@example.com');
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const ok = ({ data, error }) => (error ? stop(error.message) : data);

let user;
for (let page = 1; !user; page++) {
  const { users } = ok(await db.auth.admin.listUsers({ page, perPage: 1000 }));
  user = users.find((u) => u.email === email);
  if (users.length < 1000) break;
}
if (!user) stop('No account uses that email yet. Sign up in the app first.');
if (!ok(await db.from('profiles').select('id').eq('id', user.id).maybeSingle())) stop('Finish creating the profile in the app first.');
if (ok(await db.from('businesses').select('id').eq('handle', 'dhaago').maybeSingle())) stop('The sample shop is already there. Nothing was changed.');

const { P, faqs } = JSON.parse(readFileSync(new URL('./sample-shop.json', import.meta.url), 'utf8'));
const biz = ok(await db.from('businesses').insert({ owner_id: user.id, name: 'Dhaago Clothing', handle: 'dhaago', category: 'Clothing shop', code: 'DH', email: 'hello@dhaago.example', color: '#0a5560', bio: 'Everyday clothes cut and stitched in Lalitpur. Cotton, linen and wool, in small batches.', hours: 'Sunday to Friday: 10:00 – 19:00\nSaturday: 11:00 – 17:00' }).select('id').single());
const shops = ok(await db.from('shops').insert([{ business_id: biz.id, name: 'Jhamsikhel shop', address: 'Jhamsikhel Road, Lalitpur' }, { business_id: biz.id, name: 'Patan shop', address: 'Mangal Bazaar, Patan' }]).select('id,name'));
const patan = shops.find((s) => s.name === 'Patan shop').id;
const products = ok(await db.from('products').insert(P.map(({ floor, ...p }) => ({ ...p, business_id: biz.id, not_at: ['hoodie', 'jacket', 'trousers'].includes(p.art) ? [patan] : [] }))).select('id,name'));
ok(await db.from('product_rules').insert(products.map((p) => ({ product_id: p.id, floor: P.find((x) => x.name === p.name).floor }))));
ok(await db.from('twin_settings').upsert({ business_id: biz.id, negotiate: true, bulk_qty: 10, discount: 10 }));
ok(await db.from('faqs').insert(faqs.map((f) => ({ ...f, business_id: biz.id }))));
const hubs = [['Kathmandu Makers Market', 'Small business', 'rooftops', 'Stall holders, tailors, potters and printers planning markets together.'], ['Patan Small Business Circle', 'Business advice', 'tea', 'Owners swapping advice on suppliers, tax dates, hiring and rent.'], ['Shivapuri Weekend Hikers', 'Outdoors', 'mountain', 'Early starts, easy trails and hot tea at the top.']];
if (!ok(await db.from('hubs').select('id').eq('name', hubs[0][0])).length) {
  const made = ok(await db.from('hubs').insert(hubs.map(([name, topic, art, description]) => ({ name, topic, art, description, created_by: user.id }))).select('id'));
  ok(await db.from('hub_members').insert(made.map((h) => ({ hub_id: h.id, user_id: user.id, role: 'organiser' }))));
}
console.log(`Added Dhaago Clothing with ${products.length} products. Its Twin is off until you turn it on.`);
