import {planningBrief} from '../dashboard/server/project-brief.mjs';
import {configuration} from '../src/pipeline.ts';
import {Budget,planVideo,expandStoryboardNarration} from '../src/providers.ts';
import {checkedStoryboard,scopeCandidate} from '../src/storyboard.ts';
import {safeDiagnostic,validationCategory} from './generation-diagnostics.mjs';
export const inferStoryboard=async(op,signal,reserveCall)=>{
  const budget=new Budget(reserveCall),settings=configuration(undefined,false);
  // Leave time for validation and the final MongoDB transaction. Every nested
  // provider/fallback call shares this deadline and the existing four-call cap.
  budget.planningDeadline=Math.min(op.deadline?+new Date(op.deadline):Infinity,Date.now()+300000)-15000;
  const context=op.action==='edit'?JSON.stringify({sourceStoryboard:op.sourcePlan,scope:op.args.scope,sceneId:op.args.sceneId,feedback:op.args.feedback,exactNarration:op.args.narration}):'';
  let repair='';
  for(let attempt=0;attempt<4;attempt++){
   try{
    const plan=await planVideo(op.topic,settings,budget,'Create a complete storyboard for review, with explanatory motion in every scene. Target 60–90 seconds, accepting 40–90 seconds. For edits, return the complete plan, preserve all unrequested content and scene IDs, and preserve exactNarration verbatim while repairing animation cue phrases. '+planningBrief(op)+context+'\n'+repair,signal);
    return op.action==='edit'?scopeCandidate(op.sourcePlan,plan,op.args.scope==='scene'?op.args.sceneId:undefined,op.args.narration):checkedStoryboard(plan);
   }catch(e){
    console.warn(JSON.stringify({event:'storyboard_attempt_failed',operationId:op._id,attempt:attempt+1,calls:budget.planningCalls,...safeDiagnostic(e,'Planning scenes'),category:validationCategory(e)}));
    if(!signal.aborted&&op.action==='start'&&settings.storyboardProvider==='gemini'&&!budget.usingFreeModel&&e.candidate&&Number(e.message.match(/Narration has (\d+) words/)?.[1])<100&&budget.planningCalls<4){
     try{return checkedStoryboard(await expandStoryboardNarration(e.candidate,settings,budget,signal));}
     catch(repairError){if(signal.aborted)throw repairError;if(!repairError.candidate)repairError.candidate=e.candidate;e=repairError;}
    }
    if(signal.aborted||attempt===3||budget.planningCalls>=4)throw e;
    // A transient outage must not erase the last usable candidate and restart
    // the entire lesson from scratch on the next attempt.
    if(e.candidate)repair='Repair validation: '+String(e.message).slice(0,1200)+'. Correct the previous candidate while preserving valid content: '+JSON.stringify(e.candidate);}
  }
};
