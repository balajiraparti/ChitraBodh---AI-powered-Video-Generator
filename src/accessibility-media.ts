import type {Plan,Timeline} from './contracts';

type Scene=Plan['scenes'][number];
type SceneTiming=Timeline['scenes'][number];

export interface SceneAccessibilitySummary {
  id:string;
  heading:string;
  narration:string;
  visualDescription:string;
  start?:number;
  end?:number;
}

const ACTION_VERBS:Record<string,string>={
  reveal:'appears',
  pop:'pops in',
  slide_up:'slides up',
  draw:'draws on screen',
  fade_out:'fades out',
  move:'moves across the frame',
  pulse:'pulses for emphasis',
  rotate:'rotates',
  ring:'is highlighted by an expanding ring',
  grow:'grows larger',
  shake:'shakes',
  flow:'shows directional flow'
};

const PHASE_DESCRIPTIONS:Record<string,string>={
  overview:'Full landscape showing the sun, lake, mountains, clouds, and river.',
  evaporation:'The sun warms the lake as schematic vapor rises toward the sky.',
  condensation:'Rising vapor cools into growing droplets inside the cloud.',
  precipitation:'Raindrops fall from the cloud toward the hills and lake.',
  collection:'Rainwater flows downhill through the river and filters into the soil.'
};

function cleanLabel(text:string){
  return text.replace(/\s+/g,' ').trim();
}

function vttTime(seconds:number){
  const clamped=Math.max(0,Number.isFinite(seconds)?seconds:0);
  const totalMs=Math.round(clamped*1000);
  const ms=totalMs%1000;
  const totalSeconds=Math.floor(totalMs/1000);
  const s=totalSeconds%60;
  const totalMinutes=Math.floor(totalSeconds/60);
  const m=totalMinutes%60;
  const h=Math.floor(totalMinutes/60);
  return `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}.${String(ms).padStart(3,'0')}`;
}

function clockTime(seconds:number){
  const clamped=Math.max(0,Math.floor(Number.isFinite(seconds)?seconds:0));
  const m=Math.floor(clamped/60);
  const s=clamped%60;
  return `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
}

function sanitizeCueText(text:string){
  return text.replace(/\r\n?/g,'\n').replace(/-->/g,'→').replace(/\n{2,}/g,'\n').trim();
}

/**
 * Deterministically describes what a scene shows visually based solely on
 * validated plan data, without inventing facts outside the storyboard.
 */
export function describeSceneVisuals(scene:Scene):string{
  if(scene.illustration){
    const objects=scene.illustration.objects;
    const names=new Map<string,string>();
    const visualItems:string[]=[];
    const connectors:string[]=[];
    for(const obj of objects){
      const base=cleanLabel(obj.label)||obj.kind.replace(/_/g,' ');
      names.set(obj.id,base);
      if(obj.kind!=='arrow'&&obj.kind!=='line'){
        visualItems.push(obj.label?`${base} (${obj.kind.replace(/_/g,' ')})`:base);
      }
    }
    for(const obj of objects){
      if(obj.kind==='arrow'||obj.kind==='line'){
        const from=obj.fromId?(names.get(obj.fromId)||obj.fromId):undefined;
        const to=obj.toId?(names.get(obj.toId)||obj.toId):undefined;
        const text=cleanLabel(obj.label);
        if(from&&to)connectors.push(text?`${from} to ${to} (${text})`:`${from} to ${to}`);
        else if(to)connectors.push(text?`arrow to ${to} (${text})`:`arrow to ${to}`);
      }
    }
    const actions=scene.illustration.actions.map(action=>{
      const target=names.get(action.targetId)||action.targetId;
      const verb=ACTION_VERBS[action.action]||action.action;
      return `${target} ${verb}`;
    });
    const parts:string[]=[];
    const setting=scene.illustration.setting&&scene.illustration.setting!=='plain'?`${scene.illustration.setting} scene`:`${scene.illustration.background} backdrop`;
    parts.push(`Visuals (${setting}): ${visualItems.join(', ')}.`);
    if(connectors.length)parts.push(`Connections: ${connectors.join('; ')}.`);
    if(actions.length)parts.push(`Visual sequence: ${actions.join('; ')}.`);
    return parts.join(' ');
  }
  if(scene.arrayStory){
    const {values,target,events}=scene.arrayStory;
    const steps=events.map(event=>{
      if(event.action==='show')return `shows array [${values.join(', ')}]`;
      if(event.action==='compare')return `compares index ${event.mid} (value ${values[event.mid]}) with target ${target}`;
      if(event.action==='discard_left')return `discards left half and narrows range to indices ${event.mid+1}–${event.high}`;
      if(event.action==='discard_right')return `discards right half and narrows range to indices ${event.low}–${event.mid-1}`;
      if(event.action==='found')return `finds ${target} at index ${event.mid}`;
      return `confirms ${target} is not in the array`;
    });
    return `Binary search diagram of sorted array [${values.join(', ')}] searching for ${target}. Steps: ${steps.join('; ')}.`;
  }
  if(scene.motion){
    const detail=PHASE_DESCRIPTIONS[scene.motion.phase]||'Animated water-cycle landscape.';
    return `Water-cycle landscape (${scene.motion.phase}): ${detail}`;
  }
  const labels=scene.nodes.map(node=>cleanLabel(node.label)).filter(Boolean);
  const edgeText=scene.edges.map(edge=>{
    const from=scene.nodes.find(n=>n.id===edge.from)?.label||edge.from;
    const to=scene.nodes.find(n=>n.id===edge.to)?.label||edge.to;
    return `${from} to ${to}`;
  });
  const layoutName=scene.layout==='comparison'?'Comparison cards':scene.layout==='process_diagram'?'Process diagram':'Concept diagram';
  const parts=[`${layoutName}${labels.length?`: ${labels.join(', ')}`:'.'}`];
  if(edgeText.length)parts.push(`Connections: ${edgeText.join('; ')}.`);
  return parts.join(' ');
}

export function formatWebVtt(timeline:Timeline):string{
  const lines=['WEBVTT',''];
  let index=1;
  for(const caption of timeline.captions){
    const text=sanitizeCueText(caption.text);
    if(!text||!Number.isFinite(caption.start)||!Number.isFinite(caption.end))continue;
    const start=Math.max(0,caption.start);
    const end=Math.max(start+0.05,caption.end);
    lines.push(String(index++),`${vttTime(start)} --> ${vttTime(end)}`,text,'');
  }
  return lines.join('\n');
}

export function formatDescriptionsVtt(plan:Plan,timeline:Timeline):string{
  const lines=['WEBVTT',''];
  let index=1;
  for(let i=0;i<plan.scenes.length;i++){
    const scene=plan.scenes[i];
    const timing=timeline.scenes[i];
    if(!timing||!Number.isFinite(timing.start)||!Number.isFinite(timing.end))continue;
    const start=Math.max(0,timing.start);
    const end=Math.max(start+0.1,timing.end);
    const text=sanitizeCueText(`Scene ${i+1}: ${scene.heading}. ${describeSceneVisuals(scene)}`);
    lines.push(String(index++),`${vttTime(start)} --> ${vttTime(end)}`,text,'');
  }
  return lines.join('\n');
}

export function sceneAccessibilityList(plan:Plan,timeline?:Timeline):SceneAccessibilitySummary[]{
  return plan.scenes.map((scene,i)=>{
    const timing:SceneTiming|undefined=timeline?.scenes[i];
    return {
      id:scene.id,
      heading:scene.heading,
      narration:scene.narration,
      visualDescription:describeSceneVisuals(scene),
      ...(timing?{start:timing.start,end:timing.end}:{})
    };
  });
}

export function formatTranscriptText(plan:Plan,timeline:Timeline):string{
  const lines=[
    plan.title,
    `Learning objective: ${plan.learningObjective}`,
    `Duration: ${Math.round(timeline.duration)} seconds`,
    ''
  ];
  const scenes=sceneAccessibilityList(plan,timeline);
  scenes.forEach((scene,i)=>{
    const range=scene.start!==undefined&&scene.end!==undefined?` [${clockTime(scene.start)} - ${clockTime(scene.end)}]`:'';
    lines.push(`Scene ${i+1}: ${scene.heading}${range}`);
    lines.push(`Narration: ${scene.narration}`);
    lines.push(`Visual description: ${scene.visualDescription}`);
    lines.push('');
  });
  return lines.join('\n');
}

