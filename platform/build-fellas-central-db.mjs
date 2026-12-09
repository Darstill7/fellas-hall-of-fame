// Offline consolidated database build. Existing checked-in evidence only.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {DatabaseSync} from 'node:sqlite';
import {loadHistoricalReceipts} from './historical-receipts.mjs';
import {loadLiveTransactionEvidence} from './live-transaction-evidence.mjs';
import {loadTradeGradeSources} from './trade-grade-sources.mjs';
import {loadRecoveredResearch} from './load-recovered-research.mjs';
import {buildRecoveredRecordCandidates} from './recovered-record-candidates.mjs';
import {buildRecoveredWeeklyRecords} from './recovered-weekly-records.mjs';
import {buildRecoveredFrontOffice} from './recovered-front-office-records.mjs';
import {reconcileChampionLineups,buildRecoveredChampionshipKeeper} from './recovered-championship-keeper.mjs';
import {loadRecoveredTransactionWindows} from './recovered-transaction-windows.mjs';
import {buildRecoveredTransactionRecords} from './recovered-transaction-records.mjs';
import {buildRecoveredPlayerChampionship} from './recovered-player-championship.mjs';
import {buildRecoveredWaiverProduction} from './recovered-waiver-production.mjs';
import {loadLineupEvidence,buildRecoveredLineupRecords} from './recovered-lineup-records.mjs';
import {reviewRecoveredRegistry,buildRecoveredOwnership,buildRecordPublicationAudit} from './recovered-record-registry.mjs';
import {loadCertifiedPostseason,installPostseasonTables} from './central-postseason-evidence.mjs';
import {installLiveObservationTables} from './central-live-observation.mjs';
import {installPreparedSeasonTables} from './central-prepared-season.mjs';
import {rankSeason} from './nfl-season-rankings.mjs';
const root=process.cwd();
const dir=path.join(root,'data-integrity');
const target=path.join(dir,'fellas-central-v1.sqlite');
const tmp=target+'.tmp';
const builders=['build-fellas-facts.mjs','build-fellas-player-facts.mjs','build-fellas-transaction-facts.mjs'];
for(const script of builders)execFileSync(process.execPath,[path.join('platform',script)],{stdio:'inherit'});
const inputs=['fellas-consolidated-facts-v1.json','fellas-player-draft-facts-v1.json','fellas-transaction-ownership-facts-v1.json'];
const [f,p,t]=inputs.map(x=>JSON.parse(fs.readFileSync(path.join(dir,x),'utf8')));
const sources={};
for(const doc of [f,p,t])for(const [source,sha] of Object.entries(doc.sources)){
 if(sources[source])assert.equal(sources[source],sha,'Conflicting source '+source);
 sources[source]=sha;
}
// Separate roster-only events do not contribute to acquisition or FAAB counts.
const betweenWeekDrops=[];
for(const year of [...new Set(p.identity.map(r=>r.year))]){
 const source='data-integrity/between-week-roster-drops-'+year+'.json';
 if(!fs.existsSync(source))continue;
 const bytes=fs.readFileSync(source),doc=JSON.parse(bytes);
 assert.equal(doc.schema,'fellas-between-week-roster-drops-v1');assert.equal(doc.year,year);
 sources[source]=crypto.createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
 const ids=new Set();
 for(const r of doc.rows){
  assert.equal(r.year,year);assert(typeof r.id==='string'&&!ids.has(r.id));ids.add(r.id);
  assert(Number.isInteger(r.afterWeek)&&r.afterWeek>=1&&r.beforeWeek===r.afterWeek+1&&Number.isFinite(r.timestamp));
  assert(!t.transactions.some(x=>x.year===year&&x.id===r.id),'Roster drop duplicated in weekly transaction facts');
  assert(Array.isArray(r.drops)&&r.drops.length>0);
  const players=new Set();
  for(const d of r.drops){
   assert(typeof d.playerId==='string'&&!players.has(d.playerId));players.add(d.playerId);
   assert(p.identity.some(x=>x.year===year&&String(x.roster)===String(d.rosterId)),'Unknown drop owner');
   betweenWeekDrops.push({...r,playerId:d.playerId,roster:String(d.rosterId)});
  }
 }
}
const postseasonPath='data-integrity/certified-postseason-2026.json';
let postseasonReceipt=null;
if(fs.existsSync(postseasonPath)){
 const policyPath='config/autonomous-league-policy.json';
 const bytes=fs.readFileSync(postseasonPath),policyBytes=fs.readFileSync(policyPath);
 postseasonReceipt=loadCertifiedPostseason({policy:JSON.parse(policyBytes),matchups:f.matchups,identity:p.identity,archive:JSON.parse(bytes)});
 for(const [file,b] of [[postseasonPath,bytes],[policyPath,policyBytes]])sources[file]=crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
}
const preparedPolicyPath='config/autonomous-league-policy.json';
const preparedPolicy=JSON.parse(fs.readFileSync(preparedPolicyPath,'utf8'));
const preparedPath='data-integrity/prepared-season-'+(preparedPolicy.year+1)+'.json';
let preparedEvidence=null;
if(fs.existsSync(preparedPath)){
 const closeoutPath='data-integrity/certified-season-closeout-'+preparedPolicy.year+'.json';
 const bytes=fs.readFileSync(preparedPath);
 preparedEvidence=JSON.parse(bytes);
 assert.deepEqual(preparedEvidence.closeout,JSON.parse(fs.readFileSync(closeoutPath,'utf8')),'Prepared season closeout differs from canonical archive');
 for(const file of [preparedPath,closeoutPath,preparedPolicyPath]){
  const b=fs.readFileSync(file);sources[file]=crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
 }
}
const liveObservationPath='data-integrity/live-observation-'+preparedPolicy.year+'.json';
let liveObservationArchive=null;
if(fs.existsSync(liveObservationPath)){
 const bytes=fs.readFileSync(liveObservationPath);
 liveObservationArchive=JSON.parse(bytes);
 sources[liveObservationPath]=crypto.createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
}
const receipts=loadHistoricalReceipts(p.identity);
for(const [source,sha] of Object.entries(receipts.sources)){if(sources[source])assert.equal(sources[source],sha);sources[source]=sha;}
const liveTransactions=loadLiveTransactionEvidence({identity:p.identity,matchups:f.matchups,transactions:t.transactions,claims:receipts.claims,acquisitions:receipts.acquisitions,root});
for(const [source,sha] of Object.entries(liveTransactions.sources)){if(sources[source])assert.equal(sources[source],sha);sources[source]=sha;}
const gradeSources=loadTradeGradeSources();
for(const [source,sha] of Object.entries(gradeSources.sources)){if(sources[source])assert.equal(sources[source],sha);sources[source]=sha;}
const recoveredTransactions=loadRecoveredTransactionWindows(p.identity,t.transactions);
for(const [source,sha] of Object.entries(recoveredTransactions.sources)){if(sources[source])assert.equal(sources[source],sha);sources[source]=sha;}
const recoveredResearch=loadRecoveredResearch(root);
for(const [source,sha] of Object.entries(recoveredResearch.sources)){if(sources[source])assert.equal(sources[source],sha);sources[source]=sha;}
// Approved complete-population receipts only; absent seasons remain unknown.
const nflSeasonRankings=[],nflSeasonCoverage=[];
for(let year=2019;year<=2026;year++){
 const source='data-integrity/nfl-season-scoring/'+year+'.json';
 if(!fs.existsSync(source))continue;
 const bytes=fs.readFileSync(source),receipt=JSON.parse(bytes);
 assert.equal(receipt.year,year);
 const rows=rankSeason(receipt);
 sources[source]=crypto.createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
 nflSeasonRankings.push(...rows);
 nflSeasonCoverage.push({year,throughWeek:receipt.throughWeek,complete:receipt.complete,scoring:receipt.scoring,population:receipt.population,source:receipt.source,count:rows.length});
}
const playoffPath='data/playoff_explorer_verified_2016_2025_v1.json';
const playoffBytes=fs.readFileSync(playoffPath);
sources[playoffPath]=crypto.createHash('sha1').update('blob '+playoffBytes.length+'\0').update(playoffBytes).digest('hex');
const playoff=JSON.parse(playoffBytes.toString('utf8'));
assert.equal(playoff.seasons.length,10);
const titleEvidence=new Map();
for(const season of playoff.seasons)for(const m of season.matches){
 const id=[season.year,m.week,...[m.home,m.away].sort()].join(':');
 assert(!titleEvidence.has(id),'Duplicate title evidence '+id);
 const g=f.matchups.find(g=>g.id===id);
 assert(g&&g.stage!=='regular','Title game missing or incorrectly regular '+id);
 assert.equal(g.homeScore,g.home===m.home?m.homeScore:m.awayScore,id);
 assert.equal(g.awayScore,g.away===m.away?m.awayScore:m.homeScore,id);
 titleEvidence.set(id,{...m,year:season.year,matchupId:id});
}
assert.equal(titleEvidence.size,46);
const recoveredCandidates=buildRecoveredRecordCandidates(f.matchups,[...titleEvidence.values()]);
assert.equal(recoveredCandidates.categoryCount,35);
recoveredCandidates.categories.push(...buildRecoveredWeeklyRecords(f.matchups,new Set([...titleEvidence.values()].map(g=>g.year))));
recoveredCandidates.categoryCount=recoveredCandidates.categories.length;
assert.equal(recoveredCandidates.categoryCount,72);
recoveredCandidates.categories.push(...buildRecoveredFrontOffice(f.matchups,[...titleEvidence.values()],p.starts,p.identity,receipts.claims,receipts.coverage));
recoveredCandidates.categoryCount=recoveredCandidates.categories.length;
assert.equal(recoveredCandidates.categoryCount,173);
const championPath='data/championship_player_boxscores_2020_2025_v1.json';
const championBytes=fs.readFileSync(championPath);
sources[championPath]=crypto.createHash('sha1').update('blob '+championBytes.length+'\0').update(championBytes).digest('hex');
const championLineups=reconcileChampionLineups(JSON.parse(championBytes.toString('utf8')).games,[...titleEvidence.values()]);
assert.equal(championLineups.length,12);
recoveredCandidates.categories.push(...buildRecoveredChampionshipKeeper(f.matchups,[...titleEvidence.values()],championLineups,p.starts,receipts.draft));
recoveredCandidates.categoryCount=recoveredCandidates.categories.length;
assert.equal(recoveredCandidates.categoryCount,228);
recoveredCandidates.categories.push(...buildRecoveredTransactionRecords(p.identity,t.transactions,t.coverage,[...titleEvidence.values()]));
recoveredCandidates.categoryCount=recoveredCandidates.categories.length;
assert.equal(recoveredCandidates.categoryCount,252);
const waiverProduction=buildRecoveredWaiverProduction(f.matchups,[...titleEvidence.values()],p.starts,p.identity,receipts.claims,t.transactions,t.coverage);
recoveredCandidates.categories.push(...waiverProduction.categories);
recoveredCandidates.categoryCount=recoveredCandidates.categories.length;
assert.equal(recoveredCandidates.categoryCount,257);
const lineupSource=loadLineupEvidence();
for(const [source,sha] of Object.entries(lineupSource.sources)){if(sources[source])assert.equal(sources[source],sha);sources[source]=sha;}
const lineupRecords=buildRecoveredLineupRecords(f.matchups,lineupSource.rows);
recoveredCandidates.categories.push(...lineupRecords.categories);
recoveredCandidates.categoryCount=recoveredCandidates.categories.length;
assert.equal(recoveredCandidates.categoryCount,273);
const playerChampionship=buildRecoveredPlayerChampionship(championLineups,p.starts);
// Only definition metadata enters the audit; published result snapshots are not statistical inputs.
const existingRecordDefinitions=['data/expanded_records_verified_v1.json','data/legendary_records_2016_2025_v1.json'].flatMap(file=>JSON.parse(fs.readFileSync(file,'utf8')).categories.map(c=>({id:c.id??c.key,title:c.title??c.label,source:file})));
const publicationAudit=buildRecordPublicationAudit(recoveredCandidates.categories,playerChampionship.categories,existingRecordDefinitions);
assert.equal(recoveredCandidates.coverage.championshipGames,titleEvidence.size);
fs.rmSync(tmp,{force:true});
const db=new DatabaseSync(tmp);
try{
 db.exec('PRAGMA foreign_keys=ON; BEGIN;');
 db.exec(`
 CREATE TABLE metadata(key TEXT PRIMARY KEY,value TEXT NOT NULL);
 CREATE TABLE source_registry(path TEXT PRIMARY KEY,blob_sha TEXT NOT NULL);
 CREATE TABLE matchup(id TEXT PRIMARY KEY,year INTEGER NOT NULL,week INTEGER NOT NULL,home TEXT NOT NULL,away TEXT NOT NULL,home_score REAL NOT NULL,away_score REAL NOT NULL,stage TEXT NOT NULL,payload TEXT NOT NULL);
 CREATE TABLE identity(year INTEGER NOT NULL,roster TEXT NOT NULL,manager TEXT NOT NULL,payload TEXT NOT NULL,PRIMARY KEY(year,roster));
 CREATE TABLE starter(year INTEGER NOT NULL,week INTEGER NOT NULL,roster TEXT NOT NULL,player_id TEXT NOT NULL,points REAL NOT NULL,payload TEXT NOT NULL,PRIMARY KEY(year,week,roster,player_id),FOREIGN KEY(year,roster) REFERENCES identity(year,roster));
 CREATE TABLE draft_pick(year INTEGER NOT NULL,overall INTEGER NOT NULL,roster TEXT NOT NULL,player_id TEXT,payload TEXT NOT NULL,PRIMARY KEY(year,overall),FOREIGN KEY(year,roster) REFERENCES identity(year,roster));
 CREATE TABLE between_week_roster_drop(year INTEGER NOT NULL,id TEXT NOT NULL,player_id TEXT NOT NULL,roster TEXT NOT NULL,after_week INTEGER NOT NULL,before_week INTEGER NOT NULL,timestamp INTEGER NOT NULL,payload TEXT NOT NULL,PRIMARY KEY(year,id,player_id),FOREIGN KEY(year,roster) REFERENCES identity(year,roster),CHECK(before_week=after_week+1));
 CREATE TABLE transaction_fact(year INTEGER NOT NULL,id TEXT NOT NULL,type TEXT NOT NULL,payload TEXT NOT NULL,PRIMARY KEY(year,id));
 CREATE TABLE trade(year INTEGER NOT NULL,id TEXT NOT NULL,payload TEXT NOT NULL,PRIMARY KEY(year,id),FOREIGN KEY(year,id) REFERENCES transaction_fact(year,id));
 CREATE TABLE trade_side(year INTEGER NOT NULL,trade_id TEXT NOT NULL,roster TEXT NOT NULL,payload TEXT NOT NULL,PRIMARY KEY(year,trade_id,roster),FOREIGN KEY(year,trade_id) REFERENCES trade(year,id),FOREIGN KEY(year,roster) REFERENCES identity(year,roster));
 CREATE TABLE trade_acquisition(year INTEGER NOT NULL,trade_id TEXT NOT NULL,roster TEXT NOT NULL,player_id TEXT NOT NULL,payload TEXT NOT NULL,PRIMARY KEY(year,trade_id,roster,player_id),FOREIGN KEY(year,trade_id,roster) REFERENCES trade_side(year,trade_id,roster));
 CREATE TABLE trade_ownership(year INTEGER NOT NULL,trade_id TEXT NOT NULL,roster TEXT NOT NULL,player_id TEXT NOT NULL,payload TEXT NOT NULL,PRIMARY KEY(year,trade_id,roster,player_id),FOREIGN KEY(year,trade_id,roster,player_id) REFERENCES trade_acquisition(year,trade_id,roster,player_id));
 CREATE TABLE roster_snapshot(year INTEGER NOT NULL,observed_on TEXT NOT NULL,roster TEXT NOT NULL,player_id TEXT NOT NULL,payload TEXT NOT NULL,PRIMARY KEY(year,observed_on,player_id),FOREIGN KEY(year,roster) REFERENCES identity(year,roster));
 CREATE TABLE espn_draft_owner(year INTEGER NOT NULL,roster TEXT NOT NULL,manager TEXT NOT NULL,PRIMARY KEY(year,roster));
 CREATE TABLE draft_receipt(provider TEXT NOT NULL,year INTEGER NOT NULL,receipt_key TEXT NOT NULL,roster TEXT NOT NULL,manager TEXT NOT NULL,player_id TEXT NOT NULL,overall INTEGER,round INTEGER,keeper INTEGER,pick_order_verified INTEGER NOT NULL CHECK(pick_order_verified IN (0,1)),payload TEXT NOT NULL,PRIMARY KEY(provider,year,receipt_key),CHECK((pick_order_verified=0 AND overall IS NULL AND round IS NULL) OR (pick_order_verified=1 AND overall IS NOT NULL AND round IS NOT NULL)));
 CREATE VIEW recorded_keeper_selection AS SELECT year,manager,roster,player_id,overall,round,payload FROM draft_receipt WHERE provider='sleeper' AND keeper=1;
 CREATE TABLE waiver_receipt(year INTEGER NOT NULL,id TEXT NOT NULL,week INTEGER NOT NULL,status TEXT NOT NULL CHECK(status IN ('complete','failed')),bid INTEGER NOT NULL CHECK(bid>=0),managers TEXT NOT NULL,payload TEXT NOT NULL,PRIMARY KEY(year,id));
 CREATE VIEW winning_waiver_receipt AS SELECT * FROM waiver_receipt WHERE status='complete';
 CREATE TABLE waiver_receipt_coverage(year INTEGER PRIMARY KEY,through_week INTEGER NOT NULL,payload TEXT NOT NULL);
 CREATE TABLE acquisition_receipt(year INTEGER NOT NULL,id TEXT NOT NULL,week INTEGER NOT NULL,type TEXT NOT NULL CHECK(type IN ('add','waiver')),roster TEXT NOT NULL,manager TEXT NOT NULL,bid INTEGER,payload TEXT NOT NULL,PRIMARY KEY(year,id),FOREIGN KEY(year,roster) REFERENCES identity(year,roster));
 CREATE TABLE acquisition_receipt_coverage(year INTEGER PRIMARY KEY,through_week INTEGER NOT NULL,payload TEXT NOT NULL);
 CREATE VIEW acquisition_transaction_links AS SELECT a.*,t.id AS matched_transaction_id,w.id AS matched_waiver_id FROM acquisition_receipt a LEFT JOIN transaction_fact t ON t.year=a.year AND t.id=a.id LEFT JOIN winning_waiver_receipt w ON w.year=a.year AND w.id=a.id;
 CREATE TABLE evidence(domain TEXT NOT NULL,ordinal INTEGER NOT NULL,payload TEXT NOT NULL,PRIMARY KEY(domain,ordinal));
 CREATE INDEX matchup_season_stage ON matchup(year,stage,week);
 CREATE INDEX starter_player ON starter(player_id,year,week);
 CREATE INDEX trade_ownership_player ON trade_ownership(player_id,year);
 CREATE VIEW regular_matchup AS SELECT * FROM matchup WHERE stage='regular';
 CREATE TABLE championship_matchup(matchup_id TEXT PRIMARY KEY,round TEXT NOT NULL,payload TEXT NOT NULL,FOREIGN KEY(matchup_id) REFERENCES matchup(id));
 CREATE VIEW classified_matchup AS SELECT m.*,CASE WHEN c.matchup_id IS NOT NULL THEN 'championship_bracket' ELSE m.stage END AS verified_stage FROM matchup m LEFT JOIN championship_matchup c ON c.matchup_id=m.id;
 `);
 const j=JSON.stringify;
 const insert=(sql,rows)=>{const stmt=db.prepare(sql);for(const r of rows)stmt.run(...r);};
 insert('INSERT INTO source_registry VALUES (?,?)',Object.entries(sources).sort(([a],[b])=>a.localeCompare(b)));
 insert('INSERT INTO matchup VALUES (?,?,?,?,?,?,?,?,?)',f.matchups.map(g=>[g.id,g.year,g.week,g.home,g.away,g.homeScore,g.awayScore,g.stage,j(g)]));
 insert('INSERT INTO championship_matchup VALUES (?,?,?)',[...titleEvidence].map(([id,m])=>[id,m.round,j(m)]));
 insert('INSERT INTO identity VALUES (?,?,?,?)',p.identity.map(r=>[r.year,r.roster,r.manager,j(r)]));
 installPostseasonTables(db,postseasonReceipt);
 installPreparedSeasonTables(db,{policy:preparedPolicy,identity:p.identity,evidence:preparedEvidence});
 installLiveObservationTables(db,{policy:preparedPolicy,identity:p.identity,archive:liveObservationArchive});
 insert('INSERT INTO starter VALUES (?,?,?,?,?,?)',p.starts.map(r=>[r.year,r.week,r.roster,r.playerId,r.points,j(r)]));
 insert('INSERT INTO draft_pick VALUES (?,?,?,?,?)',p.picks.map(r=>[r.year,r.overall,r.roster,r.playerId,j(r)]));
 insert('INSERT INTO between_week_roster_drop VALUES (?,?,?,?,?,?,?,?)',betweenWeekDrops.map(r=>[r.year,r.id,r.playerId,r.roster,r.afterWeek,r.beforeWeek,r.timestamp,j(r)]));
 assert.equal(db.prepare('SELECT count(*) AS n FROM between_week_roster_drop').get().n,betweenWeekDrops.length);
 insert('INSERT INTO transaction_fact VALUES (?,?,?,?)',t.transactions.map(r=>[r.year,r.id,r.type,j(r)]));
 insert('INSERT INTO trade VALUES (?,?,?)',f.trades.map(r=>[r.year,r.id,j(r)]));
 insert('INSERT INTO trade_side VALUES (?,?,?,?)',f.trades.flatMap(r=>r.sides.map(s=>[r.year,r.id,s.rosterId,j(s)])));
 insert('INSERT INTO trade_acquisition VALUES (?,?,?,?,?)',f.trades.flatMap(r=>r.sides.flatMap(s=>s.incoming.map(a=>[r.year,r.id,s.rosterId,a.id,j(a)]))));
 insert('INSERT INTO trade_ownership VALUES (?,?,?,?,?)',t.ownership.map(r=>[r.year,r.tradeId,r.roster,r.playerId,j(r)]));
 insert('INSERT INTO roster_snapshot VALUES (?,?,?,?,?)',t.rosterSnapshot.map(r=>[r.year,r.observedOn,r.roster,r.playerId,j(r)]));
 for(const [domain,rows] of Object.entries({brackets:f.brackets,bracketScoreEvidence:f.bracketScoreEvidence,keeperSelections:f.keeperSelections,keeperRules:[f.keeperRules],espnDraftMetadata:[receipts.espnMetadata],espnDraftSeasonMetadata:[receipts.espnSeasonMetadata],corrections:f.corrections,tradeGradeSource:gradeSources.rows,recoveredTransactionCandidate:recoveredTransactions.facts,recoveredTransactionObservation:recoveredTransactions.observations,recoveredTransactionCoverage:recoveredTransactions.coverage,liveTransactionObservation:liveTransactions.observations,liveTransactionCandidate:liveTransactions.facts,liveTransactionReconciliation:[liveTransactions.report],championLineup:championLineups,nflSeasonRanking:nflSeasonRankings,nflSeasonRankingCoverage:nflSeasonCoverage,recoveredPlayerRecord:playerChampionship.categories,recoveredPlayerCoverage:[playerChampionship.coverage],recoveredWaiverProductionCoverage:[waiverProduction.coverage],recoveredLineupObservation:lineupSource.rows,recoveredLineupCoverage:[lineupRecords.coverage],recoveredResearch:recoveredResearch.rows,recoveredRecordCandidate:recoveredCandidates.categories,recordExistingDefinitions:existingRecordDefinitions,recoveredRecordPublicationAudit:publicationAudit,recoveredRecordRegistry:reviewRecoveredRegistry(recoveredCandidates.categories),recoveredRecordOwnership:buildRecoveredOwnership(recoveredCandidates.categories),starterCoverage:p.coverage,transactionCoverage:t.coverage,limitations:[...f.limitations,...p.limitations,...t.limitations]}))insert('INSERT INTO evidence VALUES (?,?,?)',rows.map((r,i)=>[domain,i,j(r)]));
 insert('INSERT INTO espn_draft_owner VALUES (?,?,?)',receipts.espnOwners.map(r=>[r.year,r.roster,r.manager]));
 insert('INSERT INTO draft_receipt VALUES (?,?,?,?,?,?,?,?,?,?,?)',receipts.draft.map(r=>[r.provider,r.year,r.receiptKey,r.roster,r.manager,r.playerId,r.overall,r.round,r.keeper===null?null:Number(r.keeper),Number(r.pickOrderVerified),j(r.payload)]));
 insert('INSERT INTO waiver_receipt VALUES (?,?,?,?,?,?,?)',receipts.claims.map(r=>[r.year,r.id,r.week,r.status,r.bid,j(r.managers),j(r.payload)]));
 insert('INSERT INTO waiver_receipt_coverage VALUES (?,?,?)',receipts.coverage.map(r=>[r.year,r.throughWeek,j(r)]));
 assert.equal(db.prepare("SELECT count(*) AS n FROM draft_receipt WHERE provider='espn'").get().n,598);
 assert.equal(db.prepare("SELECT count(*) AS n FROM draft_receipt WHERE year=2018 AND overall IS NULL AND round IS NULL").get().n,160);
 for(const year of [2025,2026]){
  assert.equal(db.prepare("SELECT count(*) AS n FROM draft_receipt WHERE year=?").get(year).n,150);
  assert.equal(db.prepare("SELECT count(*) AS n FROM recorded_keeper_selection WHERE year=?").get(year).n,20);
  for(const row of db.prepare("SELECT manager,count(*) AS n FROM recorded_keeper_selection WHERE year=? GROUP BY manager").all(year))assert.equal(row.n,2);
 }
 const tracked=f.keeperSelections.flatMap(m=>m.keepers.map(k=>({manager:m.manager,round:k.round2026,player:k.player})));
 const observed=db.prepare("SELECT manager,round,payload FROM recorded_keeper_selection WHERE year=2026").all().map(r=>({manager:r.manager,round:r.round,player:JSON.parse(r.payload).player}));
 const key=r=>JSON.stringify([r.manager,r.round,r.player]);
 assert.deepEqual(tracked.map(key).sort(),observed.map(key).sort(),'2026 tracker must match original draft receipts');
 for(const r of receipts.coverage){const actual=db.prepare('SELECT count(*) AS n,coalesce(sum(bid),0) AS spend FROM winning_waiver_receipt WHERE year=?').get(r.year);assert.equal(actual.n,r.complete);assert.equal(actual.spend,r.spend);assert.equal(db.prepare("SELECT count(*) AS n FROM waiver_receipt WHERE year=? AND status='failed'").get(r.year).n,r.failed);}
 insert('INSERT INTO acquisition_receipt VALUES (?,?,?,?,?,?,?,?)',receipts.acquisitions.map(r=>[r.year,r.id,r.week,r.type,r.roster,r.manager,r.bid,j(r.payload)]));
 insert('INSERT INTO acquisition_receipt_coverage VALUES (?,?,?)',receipts.acquisitionCoverage.map(r=>[r.year,r.throughWeek,j(r)]));
 for(const r of receipts.acquisitionCoverage)assert.equal(db.prepare('SELECT count(*) AS n FROM acquisition_receipt WHERE year=?').get(r.year).n,r.count);
 assert.equal(db.prepare("SELECT count(*) AS n FROM acquisition_transaction_links WHERE type='waiver' AND matched_waiver_id IS NULL").get().n,0);
 assert.equal(db.prepare("SELECT count(*) AS n FROM acquisition_receipt WHERE year=2023 AND roster='2' AND manager<>'Evans'").get().n,0);
 assert.equal(db.prepare("SELECT count(*) AS n FROM evidence WHERE domain='recoveredResearch'").get().n,recoveredResearch.rows.length);
 assert.equal(db.prepare("SELECT count(*) AS n FROM evidence WHERE domain='recoveredRecordCandidate'").get().n,recoveredCandidates.categoryCount);
 for(const r of liveTransactions.report.newTransactions)assert(!db.prepare('SELECT id FROM transaction_fact WHERE year=2026 AND id=?').get(r.id),'Live candidate leaked into canonical transactions');
 for(const r of liveTransactions.report.newWaivers)assert(!db.prepare('SELECT id FROM waiver_receipt WHERE year=2026 AND id=?').get(r.id),'Live candidate leaked into canonical waivers');
 for(const r of liveTransactions.report.newAcquisitions)assert(!db.prepare('SELECT id FROM acquisition_receipt WHERE year=2026 AND id=?').get(r.id),'Live candidate leaked into canonical acquisitions');
 const counts={};
 for(const name of ['matchup','championship_matchup','identity','starter','draft_pick','transaction_fact','trade','trade_side','trade_acquisition','trade_ownership','roster_snapshot','espn_draft_owner','draft_receipt','waiver_receipt','waiver_receipt_coverage','acquisition_receipt','acquisition_receipt_coverage'])counts[name]=Number(db.prepare('SELECT count(*) AS n FROM '+name).get().n);
 assert.equal(counts.matchup,f.matchups.length);
 assert.equal(counts.championship_matchup,46);
 assert.equal(db.prepare("SELECT count(*) AS n FROM classified_matchup WHERE verified_stage='championship_bracket'").get().n,46);
 assert.equal(counts.trade,58);assert.equal(counts.trade_side,118);assert.equal(counts.trade_acquisition,188);assert.equal(counts.trade_ownership,counts.trade_acquisition);
 assert.equal(counts.starter,p.starts.length);assert.equal(counts.draft_pick,p.picks.length);
 assert.equal(db.prepare("SELECT count(*) AS n FROM regular_matchup WHERE year=2020").get().n,65);
 assert.equal(db.prepare("SELECT count(*) AS n FROM regular_matchup WHERE year=2021").get().n,65);
 assert.equal(db.prepare("SELECT count(*) AS n FROM identity WHERE year=2023 AND roster='2' AND manager='Evans'").get().n,1);
 assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);
 insert('INSERT INTO metadata VALUES (?,?)',[['status','STAGED_NOT_PUBLISHED'],['schema','fellas-central-v1'],['counts',j(counts)],['sourceManifestSha256',crypto.createHash('sha256').update(j(Object.entries(sources).sort())).digest('hex')]]);
 db.exec('COMMIT;');
 assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
 console.log(j({counts,status:'STAGED_NOT_PUBLISHED'}));
}catch(e){try{db.exec('ROLLBACK')}catch{};throw e;}finally{db.close();}
fs.renameSync(tmp,target);
