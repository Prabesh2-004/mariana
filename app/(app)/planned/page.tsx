'use client';
import { Badge, Btn, Icon, Page, Row, useOverlay } from '@/components/ui';
const P: [string, string, string, string[]][] = [
  ['mic', 'Voice messages', 'Record and send your voice in any chat.', ['Hold to record, release to send', 'Listen back before sending', 'Private links that expire']],
  ['audio-lines', 'Voice clone', 'Let the Twin answer voice notes in your own voice.', ['Record three short samples', 'Listen back and approve the voice', 'Choose which customers can hear it']],
  ['video', 'Voice and video calls', 'Call a contact or a shop from the same chat.', ['One-to-one voice calls', 'Video for showing products', 'Missed calls appear in the chat']],
  ['wifi-off', 'Offline Lite Twin', 'Basic answers from your phone when the network drops.', ['Opening hours and prices saved on the device', 'Messages wait until you reconnect', 'No price offers while offline']],
  ['inbox', 'One inbox for every platform', 'WhatsApp, Instagram and Messenger beside your MARIANA chats.', ['Reply without switching apps', 'See where each customer wrote from', 'Use the same Twin rules everywhere']],
  ['calendar-clock', 'Twin schedule', 'Decide when the Twin answers and when you do.', ['Twin after closing time, you during the day', 'Holiday hours', 'Handover message when you are back']],
  ['chart-no-axes-column', 'Business insights', 'See what customers ask for and where sales stall.', ['Most asked questions', 'Inquiries that became orders', 'Staff roles and permissions']]];
export default function Planned() {
  const { open, close } = useOverlay();
  return <Page title="Planned features" sub="Ideas for later. None of these work yet." back="/profile"><div className="card list">{P.map(([i, n, l, pts]) => <Row key={n} i={i} title={n} sub={l} end={<Badge>Planned</Badge>} onClick={() => open(n, <><h2>{n}</h2><p>{l}</p><ul className="ticks">{pts.map((x) => <li key={x}><Icon n="check" s={17} /> {x}</li>)}</ul><Btn c="ghost" onClick={close}>Close</Btn></>)} />)}</div></Page>;
}
