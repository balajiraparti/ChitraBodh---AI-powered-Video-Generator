import UnderstandingThread from '../components/UnderstandingThread';
import UiIcon from '../components/UiIcon';
export default function Home(){return <div className="stitch-home"><section className="grid grid-cols-1 lg:grid-cols-12 gap-space-xl items-start mb-24">

<div className="lg:col-span-7 flex flex-col pt-2 lg:pt-6">



<h1 className="text-display font-display text-on-surface tracking-tight mb-6 max-w-xl">
          Your idea. <span className="font-instrument italic font-normal text-[4rem] text-primary">A clearer picture.</span>
</h1>

<p className="text-body-lg font-body-lg text-secondary mb-8 max-w-lg leading-relaxed">Turn a topic into a narrated explainer with diagrams that move with the explanation.</p>

<div className="flex flex-wrap items-center gap-space-md mb-12">
<a className="min-h-[44px] px-5 rounded-xl bg-primary-container text-on-primary font-label-md text-label-md font-semibold hover:bg-primary transition-all duration-150 active:scale-[0.99] flex items-center gap-2 shadow-sm" href="/sign-in">
<span className="">Create a video</span>
<UiIcon name="play_circle" size={18}/>
</a>
<a className="h-[44px] px-4 rounded-xl border border-brand-stroke bg-surface-container-lowest text-brand-ink font-label-md text-label-md font-semibold hover:bg-surface-container-low transition-colors duration-150 active:scale-[0.99] flex items-center gap-2" href="/preview"><span className="">Explore preview</span><UiIcon name="south" size={18} className="text-brand-muted"/></a>
</div>

</div>

<div className="lg:col-span-5 flex flex-col items-center lg:items-end justify-center">
<figure className="landing-preview" aria-labelledby="landing-preview-title">
<video controls playsInline preload="none" width="1080" height="1920"
  poster="/media/water-cycle-poster.jpg" aria-label="Water cycle — a Chitrabodh sample explainer"
  aria-describedby="landing-preview-description">
  <source src="/media/water-cycle.mp4" type="video/mp4"/>
  Your browser does not support embedded video. <a href="/media/water-cycle.mp4">Watch the water-cycle explainer</a>.
</video>
<figcaption>
  <strong id="landing-preview-title">An idea, brought to life.</strong>
  <span id="landing-preview-description">Watch our water-cycle explainer. 1 min 10 sec · Narration and on-screen captions.</span>
  <a href="/media/water-cycle.mp4">Open video in a new page</a>
</figcaption>
</figure>
</div>
</section><UnderstandingThread/><section className="pt-8 pb-16 border-t border-brand-stroke" id="how-it-works">

<div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-12 pt-8 border-t border-brand-stroke">
<div className="flex items-start gap-3">
<div className="mt-1 text-primary">
<UiIcon name="schema" size={20}/>
</div>
<div>
<h4 className="text-label-md font-label-md text-brand-ink mb-1">Purposeful motion graphics</h4>
<p className="text-body-md font-body-md text-secondary text-sm">
              Every kinetic translation represents a state change, data transition, or spatial relationship—never cosmetic fluff.
            </p>
</div>
</div>
<div className="flex items-start gap-3">
<div className="mt-1 text-primary">
<UiIcon name="timer" size={20}/>
</div>
<div>
<h4 className="text-label-md font-label-md text-brand-ink mb-1">Synchronized pacing</h4>
<p className="text-body-md font-body-md text-secondary text-sm">
              Narration pauses dynamically during complex schematic reveals to allow cognitive absorption before advancing.
            </p>
</div>
</div>
<div className="flex items-start gap-3">
<div className="mt-1 text-primary">
<UiIcon name="closed_caption" size={20}/>
</div>
<div>
<h4 className="text-label-md font-label-md text-brand-ink mb-1">Accessible captions</h4>
<p className="text-body-md font-body-md text-secondary text-sm">
              Standard-compliant typography scales with full contrasting backgrounds, supporting sound-off mobile comprehension.
            </p>
</div>
</div>
</div>
</section></div>;}
