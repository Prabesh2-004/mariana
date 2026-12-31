import Link from 'next/link';
export default function NotFound() {
  return <div id="app" className="deep"><main id="main"><div className="page"><div className="empty"><h1>Page not found</h1><p>This link may be old, or the page was removed.</p><Link className="btn" href="/">Back to MARIANA</Link></div></div></main></div>;
}
