export const VOICES = [
 {id:'bIHbv24MWmeRgasZH58o',name:'Will',description:'Male narrator'},
 {id:'XrExE9yKIg1WjnnlVkGX',name:'Matilda',description:'Female narrator'},
] as const;
export function isSupportedVoice(id:unknown):id is string{return typeof id==='string'&&VOICES.some(voice=>voice.id===id);}
