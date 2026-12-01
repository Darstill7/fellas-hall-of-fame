import {loadLeagueData} from './league-data.mjs';

// Legacy v1 methodology is frozen; the factual inputs are not.
// Include the current league's managers in the existing ballot; all completed
// champions (including former managers) count in the championship archive.
export function buildLegacyEvidence(career,guide,brackets){
 const seasons=Object.values(guide).sort((a,b)=>a.year-b.year);
 const latest=seasons.at(-1);
 if(!latest||!Array.isArray(latest.standings)||!career?.managers||!Array.isArray(brackets?.seasons))throw Error('Incomplete Legacy evidence');
 const championships=new Map();
 for(const s of seasons.filter(x=>x.champion)){
  const b=brackets.seasons.find(x=>x.year===s.year);
  const finals=b?.matches?.filter(x=>x.round==='final')||[];
  if(finals.length!==1||finals[0].winner!==s.champion)throw Error('Championship evidence mismatch '+s.year);
  championships.set(s.year,s.champion);
 }
 if(!championships.size||championships.size!==brackets.seasons.length)throw Error('Incomplete championship history');
 const names=latest.standings.map(x=>x.name);
 if(!names.length||new Set(names).size!==names.length)throw Error('Invalid current manager roster');
 const managers=names.map(name=>{
  const row=career.managers[name];
  if(!row||![row.w,row.l,row.t,row.games].every(Number.isInteger)||row.games<=0||row.w+row.l+row.t!==row.games)throw Error('Invalid career record '+name);
  const years=[...championships].filter(([,winner])=>winner===name).map(([year])=>year);
  const manager=name==='Thommy'?'Tom':name;
  return {manager,display_name:manager,career_wins:row.w,career_losses:row.l,career_ties:row.t,career_win_pct:(row.w+row.t/2)/row.games,titles:years.length,championship_years:years,championship_component:Math.min(30,30*Math.sqrt(years.length/4))};
 });
 const counts={};for(const winner of championships.values())counts[winner]=(counts[winner]||0)+1;
 const max=Math.max(...Object.values(counts));
 return {managers,championshipCount:championships.size,mostTitles:max,titleLeaders:Object.keys(counts).filter(k=>counts[k]===max),coverage:latest.coverage||latest.summary||'Verified regular-season archive'};
}
export async function loadLegacyEvidence(){
 return buildLegacyEvidence(...await Promise.all(['careerCore','seasonGuide','playoffBrackets'].map(loadLeagueData)));
}
