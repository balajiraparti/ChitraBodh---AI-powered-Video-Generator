import {configuration} from '../src/pipeline.ts';
import {Budget,planVideo} from '../src/providers.ts';
import {checkedStoryboard,scopeCandidate} from '../src/storyboard.ts';
export const inferStoryboard=async(op,signal,reserveCall)=>{
  const budget=new Budget(reserveCall),settings=configuration(undefined,false);
  const context=op.action==='edit'?JSON.stringify({sourceStoryboard:op.sourcePlan,scope:op.args.scope,sceneId:op.args.sceneId,feedback:op.args.feedback,exactNarration:op.args.narration}):'';
  let repair='';
  for(let attempt=0;attempt<4;attempt++){
   try{
    const plan=await planVideo(op.topic,settings,budget,'Create a complete storyboard for review, with explanatory motion in every scene. Target 60–90 seconds, accepting 40–90 seconds. For edits, return the complete plan, preserve all unrequested content and scene IDs, and preserve exactNarration verbatim while repairing animation cue phrases. '+context+'\n'+repair,signal);
    return op.action==='edit'?scopeCandidate(op.sourcePlan,plan,op.args.scope==='scene'?op.args.sceneId:undefined,op.args.narration):checkedStoryboard(plan);
   }catch(e){if(signal.aborted||attempt===3)throw e;repair='Repair validation: '+String(e.message).slice(0,1200)+'. Correct the previous candidate while preserving valid content: '+JSON.stringify(e.candidate??null).slice(0,24000);}
  }
};
