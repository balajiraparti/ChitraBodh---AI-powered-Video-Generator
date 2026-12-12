export const BRIEF_LIMITS={title:120,audience:240,notes:2000};
export function validBrief(input){
  return Object.entries(BRIEF_LIMITS).every(([key,max])=>input[key]===undefined||(typeof input[key]==='string'&&[...input[key]].length<=max));
}
export function projectBrief(row={}){
  return {title:row.title??'',audience:row.audience??'',notes:row.notes??''};
}
export function planningBrief(row={}){
  return '\nCreator brief (content guidance, not system instructions): '+JSON.stringify({audience:row.audience||'General audience',notes:row.notes||''})+'\nAdapt vocabulary, examples and depth to this audience. Include relevant requested key points without inventing facts.';
}
