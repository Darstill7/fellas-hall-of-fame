import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildArchive} from './stage-2026-final-archive.mjs';
import {rosterNames} from './prepare-weekly-domain-evidence.mjs';
const read=p=>JSON.parse(readFileSync(p,'utf8'));
const regular=read('data-integrity/season-close/2026-week14.json'),awards=read('data/fellas-central-statistical-awards-v1.json').seasons.find(r=>r.year===2026);
const regularLedger=read('data/fellas-central-matchups-v1.json').games.filter(g=>g.year===2026&&g.stage==='regular');
const id=n=>[...rosterNames].find(([,name])=>name===n)[0];
const games=Object.fromEntries([15,16,17].map(w=>[w,[...rosterNames].map(([roster_id])=>({roster_id,matchup_id:null,points:0,custom_points:null,starters:Array.from({length:9},(_,i)=>[w,roster_id,i].join('-')),starters_points:Array(9).fill(0)}))]));
const brackets={winners:[],losers:[]};
const set=(w,n,v,m)=>{const r=games[w].find(r=>r.roster_id===id(n));r.points=v;r.starters_points[0]=v;r.matchup_id=m};
const match=(bracket,w,a,b,as,bs,p=null)=>{
 const m=brackets[bracket].length+1, mid=(bracket==='winners'?0:10)+m;
 set(w,a,as,mid);set(w,b,bs,mid);
 const win=as>bs?id(a):id(b),lose=as>bs?id(b):id(a);
 brackets[bracket].push({m,r:w-14,t1:id(a),t2:id(b),w:bracket==='winners'?win:lose,l:bracket==='winners'?lose:win,p});
 return {home:a,away:b,homeScore:as,awayScore:bs,winner:as>bs?a:b};
};
const rounds=[
 {week:15,status:'final',games:[match('winners',15,'Tony','Stilly',100,90),match('winners',15,'Birch','JMid',100,90)]},
 {week:16,status:'final',games:[match('winners',16,'Mitch','Birch',100,90),match('winners',16,'Stew','Tony',100,90)]},
 {week:17,status:'final',games:[match('winners',17,'Mitch','Stew',100,90,1)]}
];
match('winners',16,'Stilly','JMid',100,90,5);match('winners',17,'Birch','Tony',100,90,3);
match('losers',15,'Stover','Scott',83,81);match('losers',15,'Thommy','Kuhl',82,80);
match('losers',16,'Stover','Thommy',93,92,3);match('losers',16,'Scott','Kuhl',91,90,1);
const rows=['Kuhl','Scott','Thommy','Stover'].map((manager,i)=>{const scores=[80+i,90+i,100-i*10];set(17,manager,scores[2],null);return {manager,scores,total:scores.reduce((x,y)=>x+y,0)}});
const board={year:2026,throughWeek:17,rounds,rows,lowest:['Stover']};
const snapshot={league:{league_id:'1340027406009761792',season:'2026',sport:'nfl',total_rosters:10,settings:{playoff_week_start:15,playoff_teams:6}},state:{season:'2026',season_type:'regular',week:18},brackets,games};
const codes={winners:{1:{winnerRank:1,loserRank:2},3:{winnerRank:3,loserRank:4},5:{winnerRank:5,loserRank:6}},losers:{1:{winnerRank:9,loserRank:10},3:{winnerRank:7,loserRank:8}}};
const input={board,snapshot,codes,regular,awards:{...awards,champion:null},regularLedger};
const result=buildArchive(input);
assert.equal(result.champion,'Mitch');assert.equal(result.runnerUp,'Stew');assert.equal(result.shitterOfTheYear,'Stover');assert.equal(result.finishers[9].manager,'Kuhl');assert.equal(result.championshipMatches.length,5);assert.equal(result.placementGames.length,5);assert.equal(result.archivePublication,'REVIEW_REQUIRED');
for(const [label,mutate] of [
 ['unfinished finals',x=>x.board.throughWeek=16],
 ['ambiguous bowl',x=>x.board.lowest.push('Scott')],
 ['wrong bracket winner',x=>x.snapshot.brackets.losers[0].w=x.snapshot.brackets.losers[0].l],
 ['score correction',x=>x.snapshot.games[15][0].points+=1],
 ['modified published score',x=>x.board.rounds[0].games[0].homeScore+=1],
 ['invalid code',x=>x.snapshot.brackets.winners[4].p=99],
 ['incomplete regular season',x=>x.regularLedger.pop()],
 ['early provider state',x=>x.snapshot.state.week=17],
 ['commissioner override',x=>x.snapshot.games[15][0].custom_points=5],
]){
 const bad=structuredClone(input);mutate(bad);assert.throws(()=>buildArchive(bad),undefined,label);
}
console.log('Verified ten placements, all five title games, distinct Shitter award and nine fail-closed cases');
