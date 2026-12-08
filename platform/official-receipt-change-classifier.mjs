// Classify transaction-only differences without mutating the central archive.
import assert from 'node:assert/strict';
import {isDeepStrictEqual} from 'node:util';
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
const identity=r=>canonical(Object.fromEntries(Object.entries(r).filter(([k])=>k!=='week')));
export function classifyOfficialReceiptChanges({archived,observed,weeks}){
 const scope=new Set(weeks),old=new Map(),fresh=new Map();
 for(const r of archived){assert(typeof r.id==='string'&&!old.has(r.id),'Duplicate archived receipt');old.set(r.id,r)}
 for(const r of observed){assert(typeof r.id==='string'&&!fresh.has(r.id)&&scope.has(r.week),'Invalid observed receipt');fresh.set(r.id,r)}
 const additions=[],moves=[],unchanged=[],exceptions=[];
 for(const [id,r] of fresh){
  const prior=old.get(id);
  if(!prior){if(r.type==='trade')exceptions.push({id,reason:'NEW_TRADE'});else additions.push(r);continue}
  if(!isDeepStrictEqual(identity(prior),identity(r))){exceptions.push({id,reason:'RECEIPT_CHANGED'});continue}
  if(prior.week!==r.week){
   if(!scope.has(prior.week)||r.type==='trade')exceptions.push({id,reason:'UNSAFE_WEEK_MOVE'});
   else moves.push({id,fromWeek:prior.week,toWeek:r.week});
  }else unchanged.push(id);
 }
 for(const [id,r] of old)if(scope.has(r.week)&&!fresh.has(id))exceptions.push({id,reason:'MISSING_ARCHIVED_RECEIPT'});
 return {additions,moves,unchanged,exceptions,ready:exceptions.length===0};
}
