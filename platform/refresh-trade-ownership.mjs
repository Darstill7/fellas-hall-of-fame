import assert from 'node:assert/strict';
// Only single-roster completed nontrade drops establish a new departure.
// Preserve earlier archived exits; a later reacquisition never reopens the original spell.
export function refreshCurrentOwnership(spells,transactions){
 const events=transactions.filter(t=>t.year===2026&&t.type!=='trade'&&t.teamIds.length===1&&Number.isFinite(t.timestamp)).sort((a,b)=>a.timestamp-b.timestamp||a.id.localeCompare(b.id));
 return spells.map(s=>{
  if(s.year!==2026)return s;
  const acquired=Date.parse(s.acquiredAt);assert(Number.isFinite(acquired),'Invalid acquisition timestamp');
  const match=events.find(t=>t.timestamp>acquired&&String(t.teamIds[0])===s.roster&&t.drops.includes(s.playerId));
  if(!match)return s;
  const old=s.firstExit;const oldTime=old?Date.parse(old.utc??old.date):Infinity;
  if(old&&(!Number.isFinite(oldTime)||oldTime<=match.timestamp||old.id===match.id))return s;
  return {...s,firstExit:{id:match.id,date:match.date,utc:new Date(match.timestamp).toISOString(),type:match.type,week:match.week},sourceStatus:'completed_provider_departure'};
 });
}
