// Human-certified Trade Museum importer. Never grades a trade without audited scoring.
// Usage: FELLAS_APPROVE_TRADE_MUSEUM=YES node scripts/import-reviewed-trade-museum.mjs data-integrity/trade-certifications/2026-weekN.json [--dry-run]
import fs from 'node:fs';
import assert from 'node:assert/strict';
if(process.env.FELLAS_APPROVE_TRADE_MUSEUM!=='YES')throw Error('Explicit human approval required (FELLAS_APPROVE_TRADE_MUSEUM=YES)');
const certPath=process.argv[2],dryRun=process.argv.includes('--dry-run');
if(!certPath||!/^data-integrity\/trade-certifications\/2026-week\d+\.json$/.test(certPath))
 throw Error('Provide reviewed certification data-integrity/trade-certifications/2026-weekN.json');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const cert=read(certPath);
if(cert.schema!=='fellas-trade-museum-certification-v1'||cert.status!=='COMMISSIONER_APPROVED'||
 cert.year!==2026||!Number.isInteger(cert.through_week)||cert.through_week<1||cert.through_week>14||
 !Array.isArray(cert.trades)||!cert.trades.length||typeof cert.raw_candidate!=='string'||
 cert.raw_candidate!=='data-integrity/sleeper-sync-candidates/2026-trades-through-week'+cert.through_week+'.json')
 throw Error('Invalid or incomplete commissioner certification');
const raw=read(cert.raw_candidate);
if(raw.schema!=='fellas-sleeper-raw-trade-review-v1'||raw.status!=='REVIEW_REQUIRED'||
 raw.through_week!==cert.through_week||raw.league!=='1340027406009761792')
 throw Error('Raw completed-trade source does not match certification week or league');
const rawById=new Map(raw.trades.map(x=>[String(x.transaction_id),x]));
if(rawById.size!==raw.trades.length)throw Error('Duplicate provider trade receipts');
const sourcePath='data/trade_museum_stage66.json';
const htmlPath='analytics/trade-museum.html';
const museum=read(sourcePath),seen=new Set(museum.map(t=>String(t.id)));
const names=new Map([[1,'Stilly'],[2,'JMid'],[3,'Thommy'],[4,'Stew'],[5,'Scott'],[6,'Mitch'],[7,'Tony'],[8,'Stover'],[9,'Kuhl'],[10,'Birch']]);
const certified=[];
for(const c of cert.trades){
 const id=String(c.transaction_id||''),txn=rawById.get(id);
 if(!/^\d+$/.test(id)||!txn||seen.has(id))throw Error('Duplicate or unverified new transaction '+id);
 seen.add(id);
 if(txn.week!==c.week||!/^2026-\d\d-\d\d$/.test(c.date)||!Array.isArray(c.sides)||c.sides.length<2)
  throw Error('Missing date/week/participants for new trade '+id);
 const expected=new Set(txn.roster_ids.map(Number));
 const received=new Set(c.sides.map(s=>Number(s.roster_id)));
 if(expected.size!==received.size||[...expected].some(n=>!received.has(n)))
  throw Error('Certified participant roster IDs differ from Sleeper for '+id);
 // New certifications must bind every received player name to the exact Sleeper
 // player ID and recipient roster ID. A free-text asset list is insufficient.
 const adds=txn.adds||{},drops=txn.drops||{};
 const added=Object.keys(adds),dropped=Object.keys(drops);
 if(!added.length||added.length!==dropped.length||
    new Set(dropped).size!==dropped.length||
    added.some(player=>!/^[A-Za-z0-9_-]{1,64}$/.test(player)||!Object.hasOwn(drops,player)))
  throw Error('Raw player directions are missing or inconsistent for '+id);
 const certifiedIds=new Set();
 for(const player of added){
  const receiver=Number(adds[player]),sender=Number(drops[player]);
  if(!expected.has(receiver)||!expected.has(sender)||receiver===sender)
   throw Error('Sleeper raw player transfer is not between distinct certified rosters for '+id+' player '+player);
 }
 // Every FAAB transfer must be explicitly listed on the commissioner certificate.
 // Matching the exact raw sender, receiver and amount is stronger than a boolean.
 const budgets=Array.isArray(txn.waiver_budget)?txn.waiver_budget:[];
 const assertedBudgets=Array.isArray(c.faab_transfers)?c.faab_transfers:[];
 if(budgets.length){
  if(c.faab_reviewed!==true||assertedBudgets.length!==budgets.length)
   throw Error('Trade '+id+' needs complete reviewed FAAB sender/receiver/amount evidence');
  const normalized=x=>{
   const sender=Number(x.sender),receiver=Number(x.receiver),amount=Number(x.amount);
   if(!Number.isInteger(sender)||!Number.isInteger(receiver)||!expected.has(sender)||!expected.has(receiver)||
      sender===receiver||!Number.isInteger(amount)||amount<=0)
    throw Error('Invalid FAAB sender/receiver/amount for '+id);
   return sender+':'+receiver+':'+amount;
  };
  const actual=budgets.map(normalized).sort(),approved=assertedBudgets.map(normalized).sort();
  if(actual.some((v,i)=>v!==approved[i]))
   throw Error('Commissioner-certified FAAB transfer differs from Sleeper raw receipt for '+id);
 }else if(assertedBudgets.length){
  throw Error('FAAB claimed in certification without provider transfer for '+id);
 }
 const faabReceived=new Map();
 for(const b of budgets)faabReceived.set(Number(b.receiver),(faabReceived.get(Number(b.receiver))||0)+Number(b.amount));
 const sides=c.sides.map(s=>{
  const roster=Number(s.roster_id),mgr=names.get(roster);
  if(!mgr||s.manager!==mgr)throw Error('Unverified manager identity for '+id+' roster '+s.roster_id);
  if(!Array.isArray(s.assets)||!s.assets.length)
   throw Error('All participating sides need certified received player IDs and names for '+id);
  const namesForSide=[];
  for(const asset of s.assets){
   const player=asset?.player_id,name=asset?.name;
   if(typeof player!=='string'||!/^[A-Za-z0-9_-]{1,64}$/.test(player)||typeof name!=='string'||name.trim().length<2||/[<>+]/.test(name))
    throw Error('Certified player asset must include a numeric Sleeper player_id and safe player name for '+id);
   if(certifiedIds.has(player))throw Error('Duplicate certified received player '+player+' for '+id);
   if(!Object.hasOwn(adds,player)||Number(adds[player])!==roster)
    throw Error('Certified received player direction differs from Sleeper adds for '+id+' player '+player);
   certifiedIds.add(player);
   namesForSide.push(name.trim());
  }
  const faab=faabReceived.get(roster)||0;
  return {manager:mgr==='Thommy'?'Tom':mgr,assets:[...namesForSide,...(faab?[faab+' FAAB']:[])].join(' + '),raw_starter_points:null,started_games:null,source_status:'VERIFIED_SOURCE'};
 });
 if(certifiedIds.size!==added.length||added.some(player=>!certifiedIds.has(player)))
  throw Error('Certified received-player coverage is incomplete for '+id);
 if(txn.draft_picks?.length)throw Error('Trade '+id+' includes draft-pick fields forbidden in this league; requires separate source adjudication');
 // FAAB source equality was checked before assembling displayed receiving assets.
 // Playerless, FAAB-only, and inconsistent transfer receipts never enter the player-trade museum.
 if(!added.length)throw Error('Trade '+id+' lacks player-transfer evidence; keep as special research instead');
 certified.push({
  id,year:2026,date:c.date,week:c.week,sides,
  comparison_status:'ungraded_pending_starter_audit',
  evidence:'Sleeper completed transaction and commissioner-verified receiving sides; player-specific starter production is not yet audited. FAAB, if present, requires separate contextual interpretation.'
 });
}
const output=[...certified,...museum].sort((a,b)=>b.date.localeCompare(a.date)||String(b.id).localeCompare(String(a.id)));
const before=fs.readFileSync(htmlPath,'utf8');
if(!before.includes("loadLeagueData('trades')")||before.includes('id="archive-data"'))throw Error('Museum must use generated central projection');
const locked=read('data/trade_receipts_locked_2020_2026_v1.json');
const lockedIds=new Set(locked.rows.map(t=>String(t.id)));
if(certified.some(t=>!lockedIds.has(String(t.id))))throw Error('New transaction requires explicit source-backed locked-ledger version migration before museum import');
if(!before.includes('id="tm-audit-cutoff"'))throw Error('Missing dynamic scoring cutoff');
if(dryRun){
 console.log('DRY RUN: '+certified.length+' verified new receipts would enter Museum as ungraded; no files changed');
}else{
 throw Error('Legacy receipt writer retired: use explicit locked-ledger migration and regenerate central museum; no writes performed');
 console.log('IMPORTED '+certified.length+' verified trades; audit-snapshot values remain unchanged and newly certified trades are explicitly ungraded.');
}
