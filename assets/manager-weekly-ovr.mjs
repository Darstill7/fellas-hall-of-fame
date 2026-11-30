import {scorePairedWeek} from './paired-week-statistics.mjs';
import {latestSeasonYear} from './season-context.mjs';
import {makeRatings} from './fellas-rating-model.mjs';
const clone=x=>JSON.parse(JSON.stringify(x));
const zero=()=>({games:0,w:0,l:0,t:0});
export function weeklyOvrHistory({ledger,guide,careers,luck,endings,playoffBrackets}){
 const year=latestSeasonYear(guide),complete=ledger.games.filter(g=>g.year===year&&g.stage==='regular');
 const latestWeek=Math.max(0,...complete.map(g=>g.week));
 const names=guide[year].standings.map(r=>r.name==='Tom'?'Thommy':r.name);
 if(names.length<2||names.length%2||new Set(names).size!==names.length)throw Error('Invalid weekly rating membership');
 const output=[];
 for(let week=1;week<=latestWeek;week++){
  const games=complete.filter(g=>g.week<=week),latest=games.filter(g=>g.week===week);
  if(latest.length!==names.length/2)throw Error('Unverified '+year+' matchup coverage at week '+week);
  const careerData=clone(careers),luckData=clone(luck);
  const weeks=new Map();
  for(let w=1;w<=week;w++){
   const matches=games.filter(g=>g.week===w);
   if(matches.length!==names.length/2)throw Error('Missing '+year+' weekly pairing '+w);
   weeks.set(w,scorePairedWeek(matches,names));
  }
  for(const name of names){
   const annual=zero();let expected=0;
   for(const scores of weeks.values()){
    const own=scores.find(s=>s.name===name);if(!own)throw Error('Missing weekly owner '+name);
    for(const k of ['games','w','l','t'])annual[k]+=own[k];
    expected+=own.expectedWins;
   }
   const career=careerData.managers[name];if(!career?.annual?.[year])throw Error('Missing current manager '+name);
   const original=career.annual[year];
   for(const k of ['games','w','l','t'])career[k]+=annual[k]-original[k];
   career.annual[year]=annual;
   const l=luckData.ranked.find(x=>x.manager===name);if(!l?.bySeason?.[year])throw Error('Missing '+year+' all-play source '+name);
   const prior=l.bySeason[year];l.games+=annual.games-prior.games;l.expectedWins+=expected-prior.expectedWins;l.actualWins+=annual.w+.5*annual.t-prior.actualWins;
   l.bySeason[year]={games:annual.games,actualWins:annual.w+.5*annual.t,expectedWins:expected};
  }
  const rows=makeRatings({guide,careers:careerData,luck:luckData,endings,playoffBrackets});
  output.push({week,rows:rows.filter(r=>names.includes(r.name)).map(r=>({name:r.name,ovr:r.score,rank:r.rank,career:r.career,breakdown:r.breakdown}))});
 }
 return output;
}
