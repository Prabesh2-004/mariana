export const npr = (n: number) => 'NPR ' + Number(n).toLocaleString('en-IN');
export const list = (a: string[]) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);
export const clock = (d: string | Date) => new Date(d).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
export const day = (d: string | Date) => {
  const a = new Date(d), n = new Date(), k = Math.round((new Date(n.toDateString()).getTime() - new Date(a.toDateString()).getTime()) / 864e5);
  return k === 0 ? 'Today' : k === 1 ? 'Yesterday' : a.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(a.getFullYear() !== n.getFullYear() && { year: 'numeric' }) });
};
export const when = (d: string | Date) => `${day(d)}, ${clock(d)}`;
export const listWhen = (d: string) => (day(d) === 'Today' ? clock(d) : day(d));
export const ago = (d: string) => {
  const m = Math.floor((Date.now() - new Date(d).getTime()) / 6e4);
  return m < 1 ? 'Just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.floor(m / 60)} h ago` : day(d);
};
export const plural = (n: number, one: string, many = one + 's') => `${n.toLocaleString('en-IN')} ${n === 1 ? one : many}`;
export const online = (d: string | null | undefined) => !!d && Date.now() - new Date(d).getTime() < 9e4;
export const seen = (d: string | null | undefined) => (online(d) ? 'Online' : d ? `Last seen ${when(d).toLowerCase()}` : '');
