import {z} from 'zod';
import {ArrayStorySchema,validateArrayStories,type TimedArrayEvent} from './array-story';
import {IllustrationSchema,validateIllustration,type IllustrationAction} from './illustration';

export const ICONS = ['sun','water','cloud','rain','vapor','leaf','chip','database','bulb','arrow','book','globe','check','clock'] as const;
const node = z.object({id:z.string().regex(/^[a-z][a-z0-9_]{0,39}$/),iconId:z.enum(ICONS),label:z.string().min(1).max(32)});
export const PlanSchema = z.object({
  title:z.string().min(1).max(90),
  learningObjective:z.string().min(1).max(250),
  scenes:z.array(z.object({
    id:z.string().regex(/^[a-z][a-z0-9_]{0,39}$/),
    layout:z.enum(['icon_text','process_diagram','comparison']),
    heading:z.string().min(1).max(60),
    arrayStory:ArrayStorySchema.optional(),
    illustration:IllustrationSchema.optional(),
    motion:z.object({kind:z.literal('water_cycle'),phase:z.enum(['overview','evaporation','condensation','precipitation','collection']),triggerPhrase:z.string().min(1).max(120),occurrence:z.number().int().min(1)}).optional(),
    narration:z.string().min(20).max(1300),
    nodes:z.array(node).max(4),
    edges:z.array(z.object({from:z.string(),to:z.string()})).max(6),
    cues:z.array(z.object({phrase:z.string().min(1).max(120),occurrence:z.number().int().min(1),targetId:z.string()})).max(6)
  })).min(4).max(8)
});
export type Plan = z.infer<typeof PlanSchema>;
export type Alignment = {characters:string[];character_start_times_seconds:number[];character_end_times_seconds:number[]};
export type Timeline = {duration:number;scenes:{id:string;start:number;end:number;motionStart?:number;arrayEvents?:TimedArrayEvent[];illustrationActions?:IllustrationAction[];cues:{targetId:string;at:number}[]}[];captions:{text:string;start:number;end:number}[]};
export type VideoProps = {plan:Plan;timeline:Timeline;audioUrl?:string;captions:boolean;demo:boolean};

export function findOccurrence(text:string, phrase:string, occurrence:number):number {
  let at=-1;
  for(let i=0;i<occurrence;i++) {at=text.indexOf(phrase,at+1); if(at<0) throw new Error('A visual cue does not occur in its scene narration: '+JSON.stringify(phrase)+' (occurrence '+occurrence+'). Copy an exact substring from that scene.');}
  return at;
}
export function validatePlan(input:unknown):Plan {
  const plan=PlanSchema.parse(input);
  if(new Set(plan.scenes.map(s=>s.id)).size!==plan.scenes.length) throw new Error('Scene IDs must be unique.');
  for(const scene of plan.scenes) {
    if([scene.arrayStory,scene.illustration,scene.motion].filter(Boolean).length>1)throw new Error('Use only one scene visual engine.');
    if(scene.illustration){try{validateIllustration(scene.illustration);for(const action of scene.illustration.actions)findOccurrence(scene.narration,action.phrase,action.occurrence);}catch(error){throw new Error(`Scene "${scene.id}": ${error instanceof Error?error.message:'Invalid illustration'}`);}}
    if(scene.arrayStory){
      if(scene.motion)throw new Error('Choose one visual scene type.');
      let prior=-1;for(const event of scene.arrayStory.events){const at=findOccurrence(scene.narration,event.phrase,event.occurrence);if(at<=prior)throw new Error('Array events must follow narration order at distinct phrases.');prior=at;}
    }
    if(scene.motion)findOccurrence(scene.narration,scene.motion.triggerPhrase,scene.motion.occurrence);
    const ids=new Set(scene.nodes.map(n=>n.id));
    if(ids.size!==scene.nodes.length) throw new Error('Node IDs must be unique within a scene.');
    if(!scene.arrayStory&&!scene.illustration&&(!scene.nodes.length||!scene.cues.length))throw new Error('Icon scenes need nodes and spoken cues.');
    if(!scene.arrayStory&&!scene.illustration&&scene.layout==='comparison' && scene.nodes.length!==2) throw new Error('Comparison requires exactly two nodes.');
    for(const edge of scene.edges) if(!ids.has(edge.from)||!ids.has(edge.to)||edge.from===edge.to) throw new Error('Invalid diagram edge.');
    for(const cue of scene.cues) {if(!ids.has(cue.targetId)) throw new Error('Unknown cue target.');findOccurrence(scene.narration,cue.phrase,cue.occurrence);}
  }
  validateArrayStories(plan.scenes.map(s=>s.arrayStory));
  return plan;
}
export const scriptFor=(plan:Plan)=>plan.scenes.map(s=>s.narration).join('\n');
