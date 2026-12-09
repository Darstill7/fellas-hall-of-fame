// Read-only schedule adapter; reject incomplete or unfinalized NFL schedule evidence.
import assert from 'node:assert/strict';
export function calendarFromScoreboard({year,week,scoreboard,policy,requireFinal=true}){
 assert.equal(scoreboard.leagues?.[0]?.id,'28','Expected NFL scoreboard');
 assert.equal(scoreboard.week?.number,week,'Wrong NFL schedule week');
 assert.equal(scoreboard.season?.year,year,'Wrong NFL season');
 assert.equal(scoreboard.season?.type,2,'Expected NFL regular season');
 const events=scoreboard.events;
 assert(Array.isArray(events)&&events.length>=10&&events.length<=16,'Incomplete NFL schedule');
 const ids=new Set(),teams=new Set(),times=[];
 for(const event of events){
  assert(typeof event.id==='string'&&!ids.has(event.id),'Duplicate NFL game');ids.add(event.id);
  assert.equal(event.week?.number,week,'Unexpected event week');
  const competition=event.competitions?.[0];
  if(requireFinal){
   assert.equal(competition?.status?.type?.completed,true,'NFL schedule includes unfinished game');
   assert.equal(competition.status.type.state,'post','NFL game not final');
  }else assert(['pre','in','post'].includes(competition?.status?.type?.state),'Invalid adjacent schedule state');
  const competitors=competition.competitors;
  assert.equal(competitors?.length,2,'Missing teams');
  for(const t of competitors){assert(t.team?.id&&!teams.has(t.team.id),'Duplicate NFL team');teams.add(t.team.id)}
  const time=Date.parse(competition.date??event.date);
  assert(Number.isFinite(time),'Missing kickoff');times.push(time);
 }
 const close=Math.max(...times);
 // Compute the preceding Wednesday at configured local waiver time, using the NFL week's earliest game.
 const day= new Intl.DateTimeFormat('en-CA',{timeZone:policy.timeZone,year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(Math.min(...times)));
 const d=new Date(day+'T12:00:00Z');
 assert(Number.isFinite(+d),'Invalid schedule local date');
 const weekday=d.getUTCDay(),delta=(weekday-3+7)%7;d.setUTCDate(d.getUTCDate()-delta);
 const [hour,minute]=policy.waiverTime.split(':').map(Number);
 const localTarget=Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate(),hour,minute);
 const format=new Intl.DateTimeFormat('en-US',{timeZone:policy.timeZone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
 let instant=localTarget;
 for(let i=0;i<3;i++){const p=Object.fromEntries(format.formatToParts(new Date(instant)).filter(x=>x.type!=='literal').map(x=>[x.type,Number(x.value)]));instant+=localTarget-Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute,p.second)}
 return {week,opensAt:new Date(instant).toISOString(),finalGameKickoffAt:new Date(close).toISOString(),kickoffSource:'ESPN NFL scoreboard '+year+' regular week '+week,gameCount:events.length,gameIds:[...ids].sort()};
}
export async function fetchTransactionCalendar({year,weeks,policy,fetchImpl=fetch,allowUnfinishedWeeks=[]}){
 return Promise.all(weeks.map(async week=>{
  const url='https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard?dates='+year+'&seasontype=2&week='+week+'&limit=100';
  const r=await fetchImpl(url,{signal:AbortSignal.timeout(25000)});
  assert(r.ok,'NFL schedule HTTP '+r.status);
  return calendarFromScoreboard({year,week,scoreboard:await r.json(),policy,requireFinal:!allowUnfinishedWeeks.includes(week)});
 }));
}
