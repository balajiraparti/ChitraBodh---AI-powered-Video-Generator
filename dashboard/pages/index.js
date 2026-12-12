import Link from 'next/link';
import UnderstandingThread from '../components/UnderstandingThread';
import LandingVideo from '../components/LandingVideo';
import UiIcon from '../components/UiIcon';

export default function Home(){return <div className="stitch-home landing-home">
 <section className="landing-hero" aria-labelledby="hero-title">
  <div className="landing-intro">
   <p className="landing-kicker">Ideas in motion</p>
   <h1 id="hero-title">Your idea.<br/><span>A clearer picture.</span></h1>
   <p className="landing-description">Turn a topic into a visual lesson. Shape the scenes with AI, then create a short explainer with motion, narration and captions.</p>
   <div className="landing-actions">
    <Link className="landing-primary min-h-[44px]" href="/sign-in">Create a video <UiIcon name="arrow_forward" size={18}/></Link>
    <Link className="landing-secondary" href="/preview">Explore the workspace <UiIcon name="arrow_forward" size={18}/></Link>
   </div>
  </div>
  <LandingVideo/>
 </section>
 <UnderstandingThread/>
 <section className="landing-details" id="how-it-works" aria-labelledby="details-title">
  <h2 id="details-title">Made to make things clear</h2>
  <div className="landing-benefits">
   <article><UiIcon name="schema" size={20}/><h3>Motion that explains</h3><p>Diagrams, shapes and illustrations show how an idea works, one step at a time.</p></article>
   <article><UiIcon name="timer" size={20}/><h3>Scenes and voice, together</h3><p>Visuals follow the narration, so each part of the explanation has its moment.</p></article>
   <article><UiIcon name="closed_caption" size={20}/><h3>Follow along without sound</h3><p>Add on-screen captions to make your explainer easier to follow wherever it is watched.</p></article>
  </div>
 </section>
</div>;}
