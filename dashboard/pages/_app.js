import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useEffect } from 'react';
import UiIcon from '../components/UiIcon';
import './shell.css';
import './stitch-utilities.css';
import './daylight.css';
import './storyboard.css';
import './motion.css';
import './accessibility.css';
import './landing.css';

const destinations = [
  ['/dashboard', 'My projects', 'Projects', 'video_library'],
  ['/create', 'Create video', 'Create', 'edit_note'],
  ['/storyboards', 'Storyboards', 'Boards', 'schema'],
  ['/scheduled', 'Scheduled posts', 'Schedule', 'calendar'],
  ['/settings', 'Settings', 'Settings', 'tune']
];
const pageDescriptions = {
  '/': 'Turn a topic into a narrated vertical educational video with interactive AI storyboards and synchronized captions.',
  '/preview': 'Explore how Chitrabodh turns an educational topic into storyboarded scenes and a 9:16 vertical explainer.',
  '/sign-in': 'Sign in or create a Chitrabodh Studio account to build AI storyboards and vertical educational videos.',
  '/dashboard': 'Manage your video ideas, active renders, downloads, and project deletions in Chitrabodh Studio.',
  '/create': 'Draft an educational video topic, pick an Indian English narrator, and prepare an AI storyboard.',
  '/storyboards': 'Browse saved AI storyboard revisions and open an editable copy to refine scenes.',
  '/storyboards/[id]': 'Review, edit, and refine storyboard scenes and narration before generating your video.',
  '/jobs/[id]': 'Monitor video generation progress, preview the finished 9:16 explainer, inspect transcripts, or download assets.',
  '/publish/[id]': 'Share or schedule a finished vertical explainer to your connected Instagram professional account.',
  '/scheduled': 'Track scheduled and queued Instagram Reels, adjust upcoming times, or cancel pending posts.',
  '/settings': 'Configure your default narrator, caption preference, workspace timezone, and connected Instagram account.',
  '/deletions': 'Check the status of requested project deletions and background storage cleanup.'
};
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
  const description = pageDescriptions[pathname] || pageDescriptions['/'];
  return <div id="daylight">
    <Head><title>{current?.[1] || pageTitles[pathname] || (pathname === '/sign-in' ? 'Sign in' : 'Educational explainers')} · Chitrabodh</title><meta name="description" content={description} /><link rel="icon" type="image/svg+xml" href="/favicon.svg" /><meta name="viewport" content="width=device-width, initial-scale=1" /></Head>
    <a className="skip" href="#content">Skip to content</a>
    <header><Link className="brand" href="/"><img src="/moving-chitra.svg" width="54" height="40" alt="" />Chitrabodh</Link>{!publicPage && <span className="studio-tag">Studio</span>}
      {publicPage && pathname !== '/sign-in' && <div className="entry"><Link href="/sign-in">Sign in</Link></div>}
      {!publicPage && <nav aria-label="Workspace">{destinations.map(([url, label, shortLabel, icon]) =>
        <Link key={url} href={url} aria-current={pathname === url ? 'page' : section === url ? 'location' : undefined}><UiIcon name={icon} size={18} className="nav-icon" /><span className="nav-label-full">{label}</span><span className="nav-label-short">{shortLabel}</span></Link>)}</nav>}{!publicPage && <Link className="account-link" href="/settings" aria-label="Account settings"><UiIcon name="person" size={16} /><span className="account-link-text">Account settings</span></Link>}
    </header>
    <main data-route={pathname} id="content" tabIndex={-1}><Component {...pageProps} /></main><footer className="studio-footer">ChitraBodh · Ideas in motion. Made clear.</footer>
  </div>;
}

