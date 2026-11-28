import {z} from 'zod';
export const timingInput=z.object({mode:z.enum(['now','schedule']),dueAt:z.iso.datetime({offset:true}).optional(),timezone:z.string().max(100).optional()});
export function scheduleWindow(expiresAt,now=new Date()){
  const earliest=new Date(+now+600000),latest=new Date(+expiresAt-900000);
  return {earliestScheduleAt:earliest.toISOString(),latestScheduleAt:latest.toISOString(),canSchedule:+earliest<=+latest};
}
export function publicationTiming(args,expiresAt,now=new Date()){
  if(!timingInput.safeParse(args).success)return {error:'INVALID_REQUEST'};
  if(args.mode==='now')return {mode:'now',dueAt:now,timezone:'UTC',deadlineAt:new Date(Math.min(+expiresAt,+now+900000))};
  if(!args.dueAt||!args.timezone||/^[+-]/.test(args.timezone))return {error:'INVALID_TIMEZONE_OR_TIME'};
  try{new Intl.DateTimeFormat('en',{timeZone:args.timezone});}catch{return {error:'INVALID_TIMEZONE_OR_TIME'};}
  const dueAt=new Date(args.dueAt);
  if(+dueAt<+now+600000||+dueAt>+expiresAt-900000)return {error:'SCHEDULE_OUTSIDE_WINDOW'};
  return {mode:'schedule',dueAt,timezone:args.timezone,deadlineAt:new Date(Math.min(+expiresAt,+dueAt+900000))};
}
