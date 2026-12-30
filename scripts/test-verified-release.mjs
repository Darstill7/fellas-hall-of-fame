import assert from 'node:assert/strict';
import {checkScope,meaningful} from './verified-release.mjs';
const edit=path=>({path,status:'M'});
const receipt={path:'data-integrity/postseason-editorial/2026-week16-final.json',status:'A'};
const board=edit('data/fellas-central-shitter-bowl-2026.json');
const base=[edit('data/current-rosters-v1.json'),edit('data-integrity/roster-faab-observation-2026.json'),edit('data/fellas-central-roster-budget-2026.json')];
checkScope('roster',base);
checkScope('postseason',[board,receipt]);
for(const files of [[board],[receipt],[receipt,board,edit('index.html')],[board,edit(receipt.path)],[board,{...receipt,status:'D'}],[board,...base]])
 assert.throws(()=>checkScope('postseason',files));
for(const files of [[],base.slice(1),[...base,edit('scripts/check-hub.mjs')],[...base,receipt],[...base,edit('data-integrity/reviewed-live-transaction-evidence/2026-week14.json')]])
 assert.throws(()=>checkScope('roster',files));
const first={teams:[1],collectedAt:'2026-12-29T05:00:00Z'};
const second={...first,collectedAt:'2026-12-29T06:00:00Z'},now=Date.parse(second.collectedAt);
assert(!meaningful(first,second,now));
assert(meaningful(first,{...second,teams:[2]},now));
assert(meaningful({...first,collectedAt:'2026-12-28T05:00:00Z'},second,now));
assert.throws(()=>meaningful(first,second,now-1));
assert.throws(()=>meaningful(first,second,now+900000));
console.log('Verified publication scope, immutable results, freshness and duplicate suppression');
