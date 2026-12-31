import { heartbeat } from '@/app/actions/account';
import { readChat } from '@/app/actions/chat';

/* Small background updates. Server actions run one at a time in the browser,
   so these go through a plain request and never hold up a message being sent. */
export async function POST(req: Request) {
  const { what, id } = await req.json().catch(() => ({}));
  const r = what === 'beat' ? await heartbeat() : what === 'read' ? await readChat(id) : null;
  return r ? Response.json(r) : Response.json({ ok: false }, { status: 400 });
}
