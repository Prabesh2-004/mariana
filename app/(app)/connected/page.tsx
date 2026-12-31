'use client';
import { Badge, Page, Row } from '@/components/ui';
export default function Connected() { return <Page title="Connected accounts" sub="One day, every customer message in one inbox. This does not work yet." back="/settings"><div className="card list">{[['WhatsApp', 'message-circle'], ['Instagram', 'camera'], ['Messenger', 'send']].map(([n, i]) => <Row key={n} i={i} title={n} sub="Not connected" end={<Badge>Planned</Badge>} />)}</div></Page>; }
