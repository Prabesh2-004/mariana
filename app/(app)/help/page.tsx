'use client';
import { useState } from 'react';
import { useApp } from '@/components/app';
import { Field, Form, Icon, Page, useOverlay } from '@/components/ui';
import { askSupport } from '@/app/actions/account';
const H = [['How do I talk to a shop?', 'Open a product in Shops or Stories and choose Inquire Now. The product is attached to the chat for you.'], ['Who is replying to me?', 'In a shop chat it can be the owner or the shop’s AI assistant. The shop page says whether the assistant is on, and it tells you if you ask. Personal chats are always with a person.'], ['Can the Twin sell below my price?', 'No. Our server checks every price against the lowest price you set before it is sent.'], ['Does the Twin accept orders for me?', 'No. It prepares a summary, and you confirm or decline it.'], ['Can I use AI replies in my personal chats?', 'No. The Twin only works for a business, in chats with its customers.'], ['How do I switch to my business?', 'Tap your name under Chats, or open Menu.'], ['Can I run more than one business or shop?', 'Yes. Open Menu, then Businesses and shops.']];
export default function Help() {
  const { T } = useApp(), { toast } = useOverlay(), [n, setN] = useState(0);
  return <Page title={T('Help and support')} back="/profile"><div className="card list help">{H.map(([q, a]) => <details key={q}><summary>{q}<Icon n="chevron-down" s={18} /></summary><p>{a}</p></details>)}</div><h2>Ask us something else</h2><Form key={n} c="card" save="Send question" onSave={async (d) => { const r = await askSupport(d.text); if (!r.ok) return r.error; toast('Thanks. Your question was sent'); setN(n + 1); }}><Field label="Your question" name="text" area={3} maxLength={1000} /></Form></Page>;
}
