import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {loadLeagueData} from '../assets/league-data.mjs';
import {buildPlayerProfile} from '../assets/dynamic-player-profile.mjs';
import {eventsFor} from '../assets/player-detail.mjs';
import {fellasLeague,managerSlug} from '../assets/league-config.mjs';
globalThis.fetch=async url=>new Response(readFileSync(url));
const [career,records,rosters,index,drafts,adds,trades]=await Promise.all(['playerCareerPreview','playerRecordPreview','currentRosters','playerStartIndex','draftReceipts','acquisitionReceipts','trades'].map(loadLeagueData));
let total=0,histories=0;
for(const p of career.players){
 const profile=buildPlayerProfile(career,records,rosters,p.playerId);
 const rows=index.get(p.playerId);
 assert.equal(rows.length,p.starts);
 assert.equal(new Set(rows.map(r=>r.year+'-'+r.week)).size,p.starts);
 for(const [key,groups] of [['manager',profile.managerProduction],['year',profile.seasons]])for(const g of groups){
  const subset=rows.filter(r=>r[key]===g[key]);
  assert.equal(subset.length,g.starts);assert.equal(subset.reduce((n,r)=>n+Math.round(r.points*100),0),Math.round(g.points*100));
 }
 const events=eventsFor(p.playerId,drafts,adds,trades);
 if(events.length)histories++;
 assert(events.every(e=>e.owner&&e.date));
 total+=rows.length;
}
assert.equal(total,career.coverage.starterObservations);
for(const m of fellasLeague.managers){
 const html=readFileSync('managers/'+managerSlug(m)+'/index.html','utf8');
 for(const id of ['franchise-story','rivalry-analytics','head-to-head','rivalry-resume','season-history','legacy-resume','franchise-legends','weekly-game-log','verified-history-panel','franchise-encyclopedia','front-office-archive','full-franchise-dossier'])assert(html.includes('id="'+id+'"'),m+' '+id);
 assert(html.includes('data-franchise-legends')&&html.includes('manager-profile-tabs.mjs'));
 assert(career.players.some(p=>p.managerProduction.some(r=>r.manager===m)));
}
assert.equal(eventsFor('1',{rows:[{playerId:'1',provider:'espn'}]},{rows:[]},[]).length,0);
console.log({players:index.size,total,histories,managers:fellasLeague.managers.length});

// Every linked game must account for the published score on both sides.
const ledger=await loadLeagueData('matchups');
const sums=new Map();
for(const rows of index.values())for(const r of rows){
 const key=[r.year,r.week,r.manager,r.opponent].join('/');
 sums.set(key,(sums.get(key)??0)+Math.round(r.points*100));
}
let checked=0;
for(const g of ledger.games.filter(g=>g.stage==='regular'&&g.year>=2020)){
 for(const [team,opponent,score] of [[g.home,g.away,g.homeScore],[g.away,g.home,g.awayScore]]){
  const key=[g.year,g.week,team,opponent].join('/');
  assert.equal(sums.get(key),Math.round(score*100),key);
  sums.delete(key);
  checked++;
 }
}
assert.equal(sums.size,0);
console.log({verifiedLineups:checked});
