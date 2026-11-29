// Stage keeper evidence alongside weekly review, never update public eligibility.
import fs from 'node:fs';
import assert from 'node:assert/strict';
const league='1340027406009761792';
const canonical=JSON.parse(fs.readFileSync('data/unified_record_book_2016_2026.json','utf8'));
const week=1+Math.max(0,...canonical.games.filter(g=>g.year===2026&&g.stage==='regular').map(g=>g.week));
assert(Number.isInteger(week)&&week>=1&&week<=17);
const get=async path=>{const r=await fetch('https://api.sleeper.app/v1/'+path,{signal:AbortSignal.timeout(25000)});if(!r.ok)throw Error(path+' HTTP '+r.status);const d=await r.json();assert(Array.isArray(d),path+' expected array');return d};
const [before,drafts,...weekly]=await Promise.all([get('league/'+league+'/rosters'),get('league/'+league+'/drafts'),...Array.from({length:week+1},(_,i)=>get('league/'+league+'/transactions/'+i))]);
const draft=drafts.filter(d=>String(d.season)==='2026'&&d.status==='complete');assert.equal(draft.length,1,'Unique completed draft required');
const picks=await get('draft/'+draft[0].draft_id+'/picks');
assert.equal(picks.length,150);assert.equal(new Set(picks.map(p=>String(p.player_id))).size,150);
const after=await get('league/'+league+'/rosters');
const normalize=rs=>{assert.equal(rs.length,10);const rows=rs.map(r=>({rosterId:r.roster_id,players:[...new Set((r.players||[]).map(String))].sort(),reserve:[...(r.reserve||[])].map(String).sort(),taxi:[...(r.taxi||[])].map(String).sort()})).sort((a,b)=>a.rosterId-b.rosterId);assert.deepEqual(rows.map(r=>r.rosterId),[1,2,3,4,5,6,7,8,9,10]);assert(rows.every(r=>r.players.length>0));const ids=rows.flatMap(r=>[...new Set([...r.players,...r.reserve,...r.taxi])]);assert.equal(new Set(ids).size,ids.length,'Duplicate roster ownership');return rows};
const rosters=normalize(after);assert.deepEqual(normalize(before),rosters,'Roster changed during evidence collection; retry review');
const byId=new Map();
for(const [w,rows] of weekly.entries())for(const t of rows){if(t.status!=='complete')continue;assert(/^\d+$/.test(String(t.transaction_id)));assert(Number.isFinite(t.status_updated||t.created));const row={id:String(t.transaction_id),type:t.type,created:t.created,status_updated:t.status_updated,roster_ids:t.roster_ids,adds:t.adds||{},drops:t.drops||{}};if(byId.has(row.id))assert.deepEqual(byId.get(row.id).receipt,row,'Conflicting duplicate receipt');else byId.set(row.id,{week:w,receipt:row});}
const result={schema:'fellas-keeper-weekly-stage-v1',status:'REVIEW_REQUIRED',league,observedOn:new Date().toISOString(),transactionThroughWeek:week,coverage:weekly.map((r,w)=>({week:w,returned:r.length})),rosters,draft:{id:draft[0].draft_id,picks:picks.map(p=>({playerId:String(p.player_id),rosterId:p.roster_id,round:p.round,keeper:p.is_keeper===true}))},transactions:[...byId.values()],limitations:['Roster snapshot is current at collection, not a historical week-end roster.','Transaction window ends at proposed scoring week; later acquisitions may exist. Reconcile before publishing.','No eligibility, tenure, future declaration, keeper cost or public grade certified.']};
const dir='data-integrity/sleeper-sync-candidates';fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(dir+'/2026-keeper-evidence-through-week'+week+'.json',JSON.stringify(result,null,2)+'\n');console.log('Staged keeper evidence: '+rosters.length+' rosters, '+picks.length+' draft picks, '+byId.size+' completed transactions; review required');
