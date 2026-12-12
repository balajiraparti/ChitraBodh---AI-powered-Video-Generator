import React,{useMemo} from 'react';
import Link from 'next/link';
import StoryboardPreview from '../components/StoryboardPreview';
import {demoPlan} from '../../src/fixtures';
import {storyboardEstimate} from '../../src/storyboard-preview';

export default function Preview(){
  const timeline=useMemo(()=>storyboardEstimate(demoPlan),[]);
  const scenes=demoPlan.scenes.slice(0,3);
  return <section className="sb-workspace">
    <div className="subpage-nav"><Link className="back-link" href="/">← Back to home</Link><Link href="/sign-in">Sign in to Studio</Link></div>
    <p className="eyebrow">WORKSPACE PREVIEW</p>
    <h1>How your storyboard comes together</h1>
    <p>Every topic becomes an editable set of 9:16 visual scenes before you spend time rendering voiceover or video.</p>
    <div className="button-row">
      <Link className="action" href="/sign-in">Create your own video</Link>
      <Link href="/dashboard">Open My videos</Link>
    </div>
    <div className="preview-scenes">
      {scenes.map((scene,index)=><article className="preview-scene-card" key={scene.id}>
        <StoryboardPreview plan={demoPlan} timeline={timeline} sceneIndex={index} captions={false}/>
        <h3>{index+1}. {scene.heading}</h3>
        <p>{scene.narration}</p>
      </article>)}
    </div>
  </section>;
}
