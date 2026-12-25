import {normalizeManager} from './league-config.mjs';
const clean=name=>name==='EvansBrandon'?'Evans':normalizeManager(name);
export function draftTradeLinks(board,receipts,trades){
 const slots=new Map(),outgoing=new Map();
 for(const r of receipts){
  if(r.provider!=='sleeper'||!r.playerId)continue;
  const key=r.year+'-'+r.overall;
  slots.set(key,slots.has(key)?null:r);
 }
 for(const t of trades){
  for(const side of t.sides){
   if(side.source_status!=='VERIFIED_SOURCE')continue;
   const manager=clean(side.manager);
   for(const asset of side.outgoing??[]){
    if(!asset.id)continue;
    const key=[t.year,manager,asset.id].join(':');
    if(!outgoing.has(key))outgoing.set(key,new Map());
    outgoing.get(key).set(String(t.id),{
     week:t.week,partner:t.sides.filter(s=>s!==side).map(s=>clean(s.manager)).join(', '),
     incoming:side.assets||'Unconfirmed',package:side.outgoing.length>1||!!side.faabOut||!!side.picksOut?.length,
     grade:side.grade,provisional:side.provisional,
     href:'trade-museum.html?'+new URLSearchParams({manager,trade:String(t.id)})
    });
   }
  }
 }
 const links=new Map();
 for(const pick of board){
  const key=pick.year+'-'+pick.overall,r=slots.get(key),manager=clean(pick.manager);
  if(!r||clean(r.manager)!==manager||r.round!==pick.round||r.keeper!==pick.keeper||
     (r.receipt.playerName||r.receipt.player)!==pick.player)continue;
  const deals=outgoing.get([pick.year,manager,r.playerId].join(':'));
  links.set(key,{id:String(r.playerId),deals:deals?[...deals.values()].sort((a,b)=>a.week-b.week):[]});
 }
 return links;
}
