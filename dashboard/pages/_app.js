import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useEffect } from 'react';
import './shell.css';
import './stitch-utilities.css';
import './daylight.css';
import './storyboard.css';
import './motion.css';
import './accessibility.css';
import './landing.css';

const destinations = [['/dashboard', 'My videos'], ['/create', 'Create video'], ['/storyboards', 'Storyboards'], ['/scheduled', 'Scheduled posts'], ['/settings', 'Settings']];
export default function Workspace({ Component, pageProps }) {
  const { pathname, events } = useRouter();
  useEffect(()=>{
    const focusContent=(url,{shallow}={})=>{
      if(shallow || url.includes('#'))return;
      document.getElementById('content')?.focus();
    };
    events.on('routeChangeComplete',focusContent);
    return()=>events.off('routeChangeComplete',focusContent);
  },[events]);
  const publicPage = ['/', '/preview', '/sign-in'].includes(pathname);
  const pageTitles={'/deletions':'Deletion status','/jobs/[id]':'Video progress and review','/storyboards':'Saved storyboards','/storyboards/[id]':'Storyboard studio','/publish/[id]':'Publish video','/preview':'Workspace preview'};
  const current = destinations.find(([url]) => url === pathname);
  const section = pathname === '/deletions' ? '/dashboard' : pathname.startsWith('/storyboards/') ? '/storyboards' : pathname.startsWith('/jobs/') ? '/dashboard' : pathname.startsWith('/publish/') ? '/scheduled' : pathname;
  return <div id="daylight">
    <Head><title>{current?.[1] || pageTitles[pathname] || (pathname === '/sign-in' ? 'Sign in' : 'Educational explainers')} · Chitrabodh</title><link rel="icon" type="image/svg+xml" href="/favicon.svg" /><meta name="viewport" content="width=device-width, initial-scale=1" /></Head>
    <a className="skip" href="#content">Skip to content</a>
    <header><Link className="brand" href="/"><img src="/moving-chitra.svg" width="54" height="40" alt="" />Chitrabodh</Link>{!publicPage && <span className="studio-tag">Studio</span>}
      {publicPage && pathname !== '/sign-in' && <div className="entry"><Link href="/sign-in">Sign in</Link></div>}
      {!publicPage && <nav aria-label="Workspace">{destinations.map(([url, label]) =>
        <Link key={url} href={url} aria-current={pathname === url ? 'page' : section === url ? 'location' : undefined}>{label}</Link>)}</nav>}{!publicPage && <Link className="account-link" href="/settings">Account settings</Link>}
    </header>
    <main data-route={pathname} id="content" tabIndex={-1}><Component {...pageProps} /></main><footer className="studio-footer">ChitraBodh · Ideas in motion. Made clear.</footer>
  </div>;
}

