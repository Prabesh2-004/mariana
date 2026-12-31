/* Tells the server something in the background: "beat" (I am online) or "read" (I saw this chat). */
export const quiet = (what: 'beat' | 'read', id?: string) => fetch('/api/quiet', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ what, id }) });
