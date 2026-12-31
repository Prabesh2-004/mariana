# MARIANA

Chat, shops and an AI "Twin" that answers customers for a business. Built with Next.js, Supabase, Gemini, Resend and Cloudinary. On a computer it shows as a phone in the middle of the page; on a real phone it fills the screen.

## Set up

You need Node 22 or newer and accounts with Supabase, Resend, Google AI Studio and Cloudinary.

1. `npm install`
2. Copy `.env.example` to `.env.local` and fill in the keys. Each line says where to find its key. Never share or commit this file.
3. Create the database in your Supabase project, one of two ways:
   - Supabase dashboard > SQL Editor: paste `supabase/migrations/20261229000000_init.sql` and run it once.
   - Or: `npx supabase login`, `npx supabase link --project-ref YOUR_REF`, `npx supabase db push`.
4. In Supabase > Authentication > Sign In / Providers, keep **Email** on and turn **Allow new users to sign up** off. The app's server creates accounts itself, so nobody can go around its limits.
5. In Resend, verify your domain and put an address on it in `RESEND_FROM`.
6. `npm run dev`, then open http://localhost:3000

People register with a name, email and password, and the email address is not verified. Resend is used only for Forgot password; without its key the codes are printed in the terminal while developing. Accounts made earlier with email codes set a password through Forgot password. Without a Gemini key the Twin passes every message to the owner. Without Cloudinary keys photo uploads say they are not set up.

**Sample shop (optional).** Sign up in the app, then run `npm run seed -- you@example.com`. It adds the Dhaago Clothing shop from the prototype to your account, and three Hubs.

## Put it online

Any host that runs Next.js works. Add the same variables from `.env.local`, and set `NEXT_PUBLIC_SITE_URL` to your real address, because QR codes use it. The Twin replies after the customer's request has finished, so functions must be allowed to run for 60 seconds.

`vercel.json` runs the functions in Dublin (`dub1`), next to the Supabase database in Ireland. If you move the database, change this to the nearest region, or every save becomes slow.

## How the Twin works

- It exists only for businesses. The server starts it only for a customer's message to a shop whose Twin is on. Personal chats never reach it.
- Gemini reads the message and says what the customer wants. `lib/twin.ts` works out every price. Gemini is never given the lowest price, and the database refuses an order below it.
- When price offers are on, it bargains in steps for any quantity and stops at the lowest price. When they are off, it gives no discounts.
- Customers do not see a label on its replies. The shop page says when the assistant is on, and it answers honestly if someone asks whether it is a bot.
- If Gemini writes an amount the shop never published, the reply is held back and the owner is asked.
- When Gemini is down or the free limit is used up, the customer is told that the owner will reply, and the owner is notified.
- One business gets at most `TWIN_DAILY_LIMIT` AI replies a day, so one shop cannot use up your whole quota.
- On Gemini's free service, Google may use the text to improve its products. The app tells shop owners and customers. The paid service does not do this.

## Looking after it

Reports from users are in the `reports` table and questions from Help are in `support_messages`. Read them in Supabase > Table Editor. There is no admin page yet.

## Tests

`npm test` checks prices and permissions. The permission tests run only against a local Supabase (`npx supabase start`, needs Docker), because they create and delete accounts.
`tests/fake-gemini.mjs` is a stand-in for Gemini: run it, then start the app with `GEMINI_API_KEY=fake GEMINI_TEST_URL=http://127.0.0.1:4010 npm run dev`.

## Where things are

| Folder | What is in it |
| --- | --- |
| `app/(app)` | The screens |
| `app/actions` | Everything that changes data, with its permission checks |
| `lib/twin.ts`, `lib/server/twin.ts`, `lib/server/gemini.ts` | The Twin |
| `lib/data.ts` | Everything the screens read |
| `supabase/migrations` | The database and who may read what |
