import test from 'node:test';
import assert from 'node:assert/strict';
import {validateIllustration,objectPose,type Illustration} from '../src/illustration';
const sample=():Illustration=>({background:'paper',objects:[
 {id:'tree',kind:'tree',x:200,y:400,width:140,height:200,label:'Tree',color:'green'},
 {id:'atom',kind:'atom',x:650,y:150,width:100,height:100,label:'Carbon',color:'blue'},
 {id:'transfer',kind:'arrow',x:600,y:200,width:40,height:40,label:'Transfer',color:'teal',toId:'tree'}
],actions:[{targetId:'transfer',action:'flow',phrase:'moves into plants',occurrence:1,duration:3,repeat:true}]});
test('illustration rejects invalid geometry, references and decorative-only animation',()=>{
 validateIllustration(sample());
 const outside=sample();outside.objects[0].x=30;assert.throws(()=>validateIllustration(outside),/outside/);
 const dangling=sample();dangling.objects[2].toId='missing';assert.throws(()=>validateIllustration(dangling),/destination/);
 const wrong=sample();wrong.actions[0].targetId='tree';assert.throws(()=>validateIllustration(wrong),/Flow/);
 const still=sample();still.actions[0].action='pulse';assert.throws(()=>validateIllustration(still),/meaningful/);
 const move=sample();move.actions[0]={...move.actions[0],targetId:'tree',action:'move',toX:30,toY:400};assert.throws(()=>validateIllustration(move),/leaves/);
 const noop=sample();noop.actions[0]={...noop.actions[0],targetId:'tree',action:'move',toX:200,toY:400};assert.throws(()=>validateIllustration(noop),/Move for tree must change position/);
});
test('AI movement starts at its speech cue and reaches the requested destination',()=>{
 const object=sample().objects[1];
 const actions=[{targetId:'atom',action:'move' as const,phrase:'moves',occurrence:1,duration:3,repeat:false,toX:200,toY:300,at:5}];
 assert.equal(objectPose(object,actions,4).x,650);
 assert.ok(objectPose(object,actions,6).x<650);
 assert.equal(objectPose(object,actions,8).x,200);
 assert.equal(objectPose(object,actions,8).y,300);
});
import {repairIllustrationDraft} from '../src/providers';
test('draft normalization fixes case-only cues and light-canvas contrast without guessing missing phrases',()=>{
 const illustration=sample();illustration.objects[0].color='white';
 const draft={scenes:[{narration:'Carbon Moves Into Plants.',illustration}]};
 repairIllustrationDraft(draft);
 assert.equal(illustration.objects[0].color,'gray');
 assert.equal(illustration.actions[0].phrase,'Moves Into Plants');
 illustration.actions[0].phrase='unrelated words';repairIllustrationDraft(draft);
 assert.equal(illustration.actions[0].phrase,'unrelated words');
 const night=sample();night.background='night';night.objects[0].color='white';
 repairIllustrationDraft({scenes:[{narration:'Carbon moves into plants.',illustration:night}]});
 assert.equal(night.objects[0].color,'white');

 const zeroMoveWithConnector={scenes:[{narration:'Carbon moves into plants.',illustration:{background:'paper',objects:[
  {id:'tree',kind:'tree',x:200,y:400,width:140,height:200,label:'Tree',color:'green'},
  {id:'atom',kind:'atom',x:650,y:150,width:100,height:100,label:'Carbon',color:'blue'},
  {id:'transfer',kind:'arrow',x:420,y:280,width:30,height:30,label:'Flow',color:'teal',fromId:'atom',toId:'tree'}
 ],actions:[{targetId:'tree',action:'move',phrase:'into plants',occurrence:1,duration:2,repeat:false,toX:200,toY:400}]}}]};
 repairIllustrationDraft(zeroMoveWithConnector);
 const fixedActions=zeroMoveWithConnector.scenes[0].illustration.actions as any[];
 assert.equal(fixedActions[0].action,'pulse');
 assert.equal(fixedActions[0].toX,undefined);
 assert.ok(fixedActions.some(a=>a.action==='flow'&&a.targetId==='transfer'));

 const zeroMoveStandalone={scenes:[{narration:'Carbon moves into plants.',illustration:{background:'paper',objects:[
  {id:'tree',kind:'tree',x:200,y:400,width:140,height:200,label:'Tree',color:'green'},
  {id:'atom',kind:'atom',x:650,y:150,width:100,height:100,label:'Carbon',color:'blue'},
  {id:'sun',kind:'sun',x:120,y:120,width:90,height:90,label:'Sun',color:'gold'}
 ],actions:[{targetId:'atom',action:'move',phrase:'Carbon moves',occurrence:1,duration:2,repeat:false,toX:650,toY:150}]}}]};
 repairIllustrationDraft(zeroMoveStandalone);
 assert.equal(zeroMoveStandalone.scenes[0].illustration.actions[0].action,'move');
 assert.notEqual(zeroMoveStandalone.scenes[0].illustration.actions[0].toX,650);
});
