import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdtempSync,rmSync,cpSync,mkdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve,dirname} from 'node:path';
import {execFileSync} from 'node:child_process';
import {refresh} from './stage-roster-refresh.mjs';
const read=p=>JSON.parse(readFileSync(p,'utf8'));
const roster=read('data/current-rosters-v1.json');
const proof=read('data-integrity/roster-faab-observation-2026.json');
const players={};
const teams=roster.teams.map(t=>{
 const ids=k=>t[k].map(p=>{players[p.id]={...p,full_name:p.name};return p.id});
 const starters=ids('starters'),reserve=ids('reserve'),taxi=ids('taxi');
 return {league_id:roster.leagueId,roster_id:t.rosterId,starters,reserve,taxi,
 players:[...starters.filter(id=>id!=='0'),...reserve,...taxi,...ids('bench')],used:100-proof.balances.find(b=>b.roster===t.rosterId).remaining};
});
const windows={};
for(let w=15;w<=proof.counts.length;w++){
 const o=read('data-integrity/reviewed-live-transaction-evidence/2026-week'+w+'.json');
 windows[w]=o.rawTransactions;
 for(const r of o.acquisitionWeek.tx)for(const p of r.players)players[p.id]={...p,full_name:p.name};
}
const week=Math.min(17,proof.counts.length+1);
windows[week]??=[];
const snapshot={teams,windows,week};
const at=new Date(Date.parse(proof.collectedAt)+7*86400000).toISOString();
// This fixture exercises a normal waiver. A keeper transfer is a separate review event.
const protectedIds=new Set(read('data/keeper_ownership_snapshot_2026_v1.json').rows.map(k=>k.playerId));
assert.equal(protectedIds.size,20);assert([...protectedIds].every(id=>typeof id==='string'&&id.length));
const eligible=r=>r.players.find(id=>!protectedIds.has(id)&&![...r.starters,...r.reserve,...r.taxi].includes(id));
const t=teams.find(r=>r.used<100&&eligible(r));
assert(t,'Need a funded team with a nonkeeper bench player for the waiver fixture');
const dropped=eligible(t);
t.players.splice(t.players.indexOf(dropped),1);
players['99999999']={full_name:'Test Player',position:'WR',team:null};
t.players.push('99999999');
t.used++;
windows[week].push({transaction_id:'999999999999999999',leg:week,status:'complete',type:'waiver',
 created:Date.parse(at)-1000,settings:{waiver_bid:1},roster_ids:[t.roster_id],adds:{99999999:t.roster_id},drops:{[dropped]:t.roster_id}});
const defense=Object.values(players).find(p=>p.position==='DEF');
const expected=defense.full_name;
[defense.first_name,...defense.parts]=expected.split(' ');
defense.last_name=defense.parts.join(' ');
delete defense.full_name;
const build=x=>refresh(x,x,players,at);
t.starters[7]='0';
const result=build(snapshot)['data/current-rosters-v1.json'];
assert.equal(result.teams.find(r=>r.rosterId===t.roster_id).starters[7].id,'0');
assert(result.teams.some(r=>[...r.starters,...r.bench,...r.reserve,...r.taxi].some(p=>p.name===expected)));
assert.throws(()=>refresh(snapshot,{},players,at),/changed during/);
for(const mutate of [
 x=>x.windows[week].at(-1).status='pending',
 x=>x.windows[15].shift(),
 x=>x.windows[15][0].status='failed',
 x=>x.teams.pop(),
 x=>x.teams[0].starters[0]='unowned',
 x=>x.teams[0].reserve.push('0')
]){
 const x=structuredClone(snapshot);mutate(x);assert.throws(()=>build(x));
}
const temp=mkdtempSync(join(tmpdir(),'refresh-'));
try{
 for(const p of ['data-integrity/reviewed-live-transaction-evidence','data-integrity/keeper-2026-transaction-source-v1.json','data-integrity/faab-provider-receipts-2026.json','data/acquisitions_2026.json','data/keeper-live-acquisition-evidence-v1.json','data/fellas-central-draft-receipts-v1.json']){
  mkdirSync(dirname(join(temp,p)),{recursive:true});cpSync(p,join(temp,p),{recursive:true});
 }
 const replay=()=>execFileSync(process.execPath,[resolve('scripts/build-roster-budget-2026.mjs')],{cwd:temp,stdio:'pipe'});
 const stage=()=>{for(const [p,d] of Object.entries(build(snapshot)))writeFileSync(join(temp,p),JSON.stringify(d))};
 stage();replay();
 const report=read(join(temp,'data/fellas-central-roster-budget-2026.json'));
 assert.equal(report.rows.find(r=>r.rosterId===t.roster_id).remaining,100-t.used);
 assert.equal(report.transactions,proof.counts.reduce((a,b)=>a+b)+1);
 t.used--;stage();assert.throws(replay,/FAAB mismatch/);
 console.log('Verified waiver replay and seven exception cases');
}finally{rmSync(temp,{recursive:true,force:true})}
