import Link from 'next/link';
export const metadata = { title: 'Privacy' };
export default function Page() {
  const parts: [string, string][] = [
    ['What we keep', 'Your email address, profile, messages, orders and the files you add. Your data is stored with Supabase and photos with Cloudinary. Your password is stored only in scrambled form. Codes for a forgotten password are sent by Resend.'],
    ['Private chats', 'Chats between people are never sent to an AI. They are not end-to-end encrypted, so do not share passwords or bank details.'],
    ['Chats with a business', 'When a shop has its Mariana Twin switched on, your recent messages in that chat are sent to Google Gemini to write a reply. Replies written this way carry the Mariana Twin label. On its free service, Google may use this text to improve its products, so please keep sensitive details out of shop chats.'],
    ['Photos', 'Anyone who has the web address of a photo can open it. Vault files and voice messages are private and open with short-lived links.'],
    ['Your choices', 'In Settings you can hide your profile from search, your phone number, your last seen time and read receipts. You can block and report people and shops.'],
    ['Leaving', 'Settings has Delete my account. It removes your profile, businesses, chats and files for good. Shops keep the record of orders you placed with them.'],
  ];
  return <div id="app" className="deep"><main id="main"><div className="page"><header className="phead"><h1>Privacy</h1></header><dl className="card sims">{parts.map(([t, d]) => <div key={t}><dt>{t}</dt><dd>{d}</dd></div>)}</dl><Link className="btn ghost" href="/">Back to MARIANA</Link></div></main></div>;
}
