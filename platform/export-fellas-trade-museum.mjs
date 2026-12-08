// Public Museum projection: immutable central receipts + the single central attribution model.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const db=new DatabaseSync('data-integrity/fellas-central-v1.sqlite',{readOnly:true});
const trades=db.prepare('SELECT payload FROM trade ORDER BY year,id').all().map(r=>JSON.parse(r.payload));db.close();
const grades=read('data/fellas-central-trade-grades-v1.json');
assert.equal(grades.schema,'fellas-central-trade-grades-v1');
const key=(id,manager)=>id+'|'+manager;
const bySide=new Map(grades.rows.map(g=>[key(g.id,g.manager),g]));
assert.equal(bySide.size,grades.rows.length);
const pack=(players,faab,picks)=>[...players.map(p=>p.name),...(faab?[faab+' FAAB']:[]),...picks.map(p=>p.season+' Round '+p.round+' pick (original roster '+p.originalRosterId+')')].join(' + ');
const used=new Set();
const rows=trades.map(t=>{
 const sides=t.sides.map(s=>{
  const k=key(t.id,s.manager),g=bySide.get(k);assert(g&&!used.has(k),'Missing or duplicate central attribution '+k);used.add(k);
  assert.equal(g.year,t.year);assert.equal(g.transactionWeek,t.providerWeek);
  const available=Number.isFinite(g.points)&&Number.isInteger(g.starts)&&g.starts>=0;
  return {manager:s.manager,rosterId:s.rosterId,assets:pack(s.incoming,s.faabIn,s.picksIn),outgoingAssets:pack(s.outgoing,s.faabOut,s.picksOut),incoming:s.incoming,outgoing:s.outgoing,faabIn:s.faabIn,faabOut:s.faabOut,picksIn:s.picksIn,picksOut:s.picksOut,attributed_starter_points:available?g.points:null,attributed_started_games:available?g.starts:null,scoring_through_week:g.throughWeek,scoreStatus:available?'CENTRAL_ATTRIBUTED_REGULAR_SEASON':'WITHHELD_PENDING_RECONCILIATION',provisional:g.provisional,grade:g.candidate?.grade??null,classification:g.classification,blockers:g.blockers,source_status:'VERIFIED_SOURCE'};
 });
 assert(sides.every(s=>s.assets&&s.outgoingAssets),'Empty package '+t.id);
 const cutoffs=new Set(sides.map(s=>s.scoring_through_week));assert.equal(cutoffs.size,1);
 return {id:t.id,year:t.year,date:t.completedAt.slice(0,10),week:t.providerWeek,sides,comparison_status:'central_attribution',scoring_through_week:sides[0].scoring_through_week,evidence:'Central regular-season starter attribution: verified receiving-roster ownership, strict transaction boundary and first exit. Grades are model estimates, not official verdicts. Postseason evidence is separately reported in the central grade projection.'};
}).sort((a,b)=>b.date.localeCompare(a.date)||b.id.localeCompare(a.id));
assert.equal(used.size,bySide.size);assert.equal(rows.length,58);assert.equal(rows.flatMap(t=>t.sides).length,118);assert.equal(rows.flatMap(t=>t.sides).flatMap(s=>s.incoming).length,188);
const out='/* Generated from the central Fellas database; do not edit. */\nwindow.FELLAS_TRADE_MUSEUM='+JSON.stringify(rows).replace(/</g,'\\u003c')+';\n';
const target='assets/fellas-trade-museum-data.js';
if(process.argv.includes('--check'))assert.equal(fs.readFileSync(target,'utf8'),out,'Stale generated trade museum export');else fs.writeFileSync(target,out);
console.log(JSON.stringify({trades:rows.length,sides:used.size,withheld:rows.flatMap(t=>t.sides).filter(s=>s.attributed_starter_points===null).length}));
