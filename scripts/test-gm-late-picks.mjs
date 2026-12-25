import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gmHistory} from '../assets/gm-performance.mjs';
import {draftLossLimit} from '../assets/draft-loss-limit.mjs';

const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const data=name=>JSON.parse(read('data/'+name+'.json'));
const trades=JSON.parse(read('assets/fellas-trade-museum-data.js').split('window.FELLAS_TRADE_MUSEUM=')[1].trim().replace(/;$/,''));
const players=data('fellas-next-major-website-bundle-v1').projections['fellas-central-player-career-preview-v1.json'].players;
const seasons=gmHistory({
 draft:data('fellas-central-draft-receipts-v1'),trades,ledger:data('fellas-central-player-starts-v1'),
 adds:data('fellas-central-acquisition-receipts-v1'),schedule:data('fellas-central-matchups-v1')
},data('v9_draft_engine'),players);
assert.deepEqual([10,11,12,13,14,15].map(r=>draftLossLimit(r,1,false)),[Infinity,8,5,3,1,0]);
assert.equal(draftLossLimit(13,0,false),0);
assert.equal(draftLossLimit(13,0,true),3);
let picks=0;
for(const season of seasons)for(const team of season.league){
 const draft=team.groups.find(g=>g.source==='Draft');
 for(const p of draft.items){
  picks++;
  if(p.unresolved){assert.equal(p.delta,0);continue}
  const raw=Math.max(0,p.earned)/100-p.cost;
  if(raw>=0||p.round<=10)assert.equal(p.delta,raw);
  if(p.round===15)assert.equal(p.delta,Math.max(0,raw));
  if(p.round>=13&&!p.used&&!p.sold)assert.equal(p.delta,0);
 }
 assert.equal(draft.delta,draft.items.reduce((a,p)=>a+p.delta,0));
}
const nix=seasons.find(s=>s.year===2026).league.find(t=>t.owner==='Stilly').groups.find(g=>g.source==='Draft').items.find(p=>p.round===15);
assert.equal(nix.name,'Bo Nix');
assert.equal(nix.maxLoss,0);
assert.ok(nix.delta>=0);
console.log('Verified draft loss limits on',picks,'nonkeeper picks');
