import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {draftTradeLinks} from '../assets/draft-trade-links.mjs';
import {normalizeManager} from '../assets/league-config.mjs';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const json=name=>JSON.parse(read('data/'+name+'.json'));
const board=json('v9_draft_engine');
const trades=JSON.parse(read('assets/fellas-trade-museum-data.js').split('window.FELLAS_TRADE_MUSEUM=')[1].trim().slice(0,-1));
const receipts=[...json('fellas-central-draft-receipts-v1').rows,...json('fellas-gm-history-v1').seasons.flatMap(s=>s.picks)];
const clean=m=>m==='EvansBrandon'?'Evans':normalizeManager(m);
const results=draftTradeLinks(board,receipts,trades);
const grades=json('fellas-central-trade-grades-v1').rows;
const counts={},deals=new Set();let packages=0;
for(const r of board){
 const item=results.get(r.year+'-'+r.overall);
 assert(item,r.year+' #'+r.overall);
 const owner=clean(r.manager);
 const source=receipts.find(s=>s.year===r.year&&s.overall===r.overall&&s.provider==='sleeper');
 assert.equal(item.id,String(source.playerId));
 const expected=trades.filter(t=>t.year===r.year&&t.sides.some(s=>s.source_status==='VERIFIED_SOURCE'&&clean(s.manager)===owner&&s.outgoing.some(a=>String(a.id)===item.id)));
 assert.equal(item.deals.length,expected.length);
 for(const deal of item.deals){
  const params=new URL(deal.href,'https://example.org/').searchParams;
  assert.equal(params.get('manager'),owner);
  const trade=expected.find(t=>String(t.id)===params.get('trade'));
  assert(trade);
  const side=trade.sides.find(s=>clean(s.manager)===owner);
  assert.equal(deal.incoming,side.assets||'Unconfirmed');
  const grade=grades.find(g=>String(g.id)===String(trade.id)&&clean(g.manager)===owner);
  assert.equal(deal.grade??null,grade?.candidate?.grade??null);
  counts[r.year]=(counts[r.year]||0)+1;
  deals.add(trade.id);if(deal.package)packages++;
 }
}
const sample=receipts.find(r=>r.provider==='sleeper');
assert.equal(draftTradeLinks(board,[sample,sample],trades).size,0);
assert.equal(draftTradeLinks(board,[{...sample,manager:'Unknown'}],trades).size,0);
console.log({picks:results.size,counts,distinctTrades:deals.size,packages});
