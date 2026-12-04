// Legacy catalog keys remain stable for saved drafts, preferences and plan hashes.
export const defaultVoice = 'adam';
export function narratorChoices() {
 return [
  {id:defaultVoice,name:'Will',available:true,providerVoiceId:'bIHbv24MWmeRgasZH58o'},
  {id:'monika-sogam',name:'Matilda',available:true,providerVoiceId:'XrExE9yKIg1WjnnlVkGX'}
 ];
}
export function narratorVoiceId(id){
 const voice=narratorChoices().find(v=>v.id===id);
 if(!voice)throw new Error('Unsupported narrator');
 return voice.providerVoiceId;
}
