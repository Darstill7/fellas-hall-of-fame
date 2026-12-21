// Read-only draft evidence audit. Never infer keeper flags from draft order or player identity.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const get=async path=>{
 const r=await fetch('https://api.sleeper.app/v1/'+path,{signal:AbortSignal.timeout(30000)});
 assert(r.ok,path+' HTTP '+r.status);return r.json();
};
const known=JSON.parse(readFileSync('data/fellas-central-keeper-selections-v1.json','utf8')).rows.filter(r=>r.year===2025);
const map=new Map([[1,'Stilly'],[2,'JMid'],[3,'Thommy'],[4,'Stew'],[5,'Scott'],[6,'Mitch'],[7,'Tony'],[8,'Stover'],[9,'Kuhl'],[10,'Birch']]);
async function inspect(league,year){
 const drafts=await get('league/'+league+'/drafts');
 const completed=drafts.filter(d=>d.status==='complete'&&String(d.season)===String(year)&&d.settings?.teams===10&&d.settings?.rounds===15);
 assert.equal(completed.length,1,'Ambiguous draft');
 const d=completed[0],picks=await get('draft/'+d.draft_id+'/picks');
 assert.equal(picks.length,150);
 assert.equal(new Set(picks.map(p=>p.pick_no)).size,150);
 assert.equal(new Set(picks.map(p=>p.player_id)).size,150);
 for(const p of picks)assert(map.has(p.roster_id)&&Number.isInteger(p.round)&&p.round>=1&&p.round<=15);
 const rows=picks.filter(p=>p.is_keeper===true).map(p=>({year,manager:map.get(p.roster_id),roster:String(p.roster_id),playerId:p.player_id,overall:p.pick_no,round:p.round,player:[p.metadata?.first_name,p.metadata?.last_name].filter(Boolean).join(' ')}));
 return {year,draftId:d.draft_id,rows,flagCounts:picks.reduce((n,p)=>{const k=String(p.is_keeper);n[k]=(n[k]??0)+1;return n},{})};
}
const control=await inspect('1181421235163095040',2025);
const key=r=>[r.roster,r.playerId,r.round,r.overall].join('|');
const matches=control.rows.length===20&&known.length===20&&control.rows.every(r=>known.some(k=>key(k)===key(r)));
console.log('2025 control',JSON.stringify({flagCounts:control.flagCounts,matched:matches}));
const earlier=await inspect('1134248931308802048',2024);
console.log('2024 coverage',JSON.stringify({draftId:earlier.draftId,flagCounts:earlier.flagCounts,explicitKeepers:earlier.rows.length}));
const complete=matches&&earlier.rows.length===20&&[...map.values()].every(m=>earlier.rows.filter(r=>r.manager===m).length===2)&&earlier.rows.every(r=>r.player);
if(complete)console.log('REVIEW_REQUIRED keeper rows',JSON.stringify(earlier.rows));
else console.log('INCOMPLETE: 2024 keeper tenure remains subject to review.');
