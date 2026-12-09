// Central postseason evidence: derive seeds from finalized regular matchups and replay raw receipts.
import assert from 'node:assert/strict';
import {certifyPostseason} from './sleeper-postseason-evidence.mjs';
export function derivePostseasonSeeds({policy,matchups,identity}){
 const rows=identity.filter(r=>r.year===policy.year);
 const rosterByManager=new Map(rows.map(r=>[r.manager,Number(r.roster)]));
 assert.equal(rows.length,policy.rosterIds.length);
 assert.equal(rosterByManager.size,rows.length);
 assert.deepEqual([...rosterByManager.values()].sort((a,b)=>a-b),[...policy.rosterIds].sort((a,b)=>a-b));
 const standings=new Map(rows.map(r=>[r.manager,{roster:Number(r.roster),wins:0,ties:0,points:0}]));
 const games=matchups.filter(g=>g.year===policy.year&&g.stage==='regular');
 assert.equal(games.length,policy.regularSeasonWeeks*policy.rosterIds.length/2,'Regular season not complete');
 for(let week=1;week<=policy.regularSeasonWeeks;week++){
  const round=games.filter(g=>g.week===week),seen=new Set();
  for(const g of round){
   for(const [manager,score,against] of [[g.home,g.homeScore,g.awayScore],[g.away,g.awayScore,g.homeScore]]){
    assert(standings.has(manager)&&!seen.has(manager)&&Number.isFinite(score)&&Number.isFinite(against),'Invalid finalized matchup');
    seen.add(manager);const s=standings.get(manager);
    s.wins+=Number(score>against);s.ties+=Number(score===against);s.points+=Math.round(score*100);
   }
  }
  assert.equal(seen.size,rows.length,'Incomplete regular week');
 }
 const ranked=[...standings.values()].sort((a,b)=>(2*b.wins+b.ties)-(2*a.wins+a.ties)||b.points-a.points);
 for(let i=1;i<ranked.length;i++){
  const a=ranked[i-1],b=ranked[i];
  if(i<=policy.playoffTeams)assert(2*a.wins+a.ties!==2*b.wins+b.ties||a.points!==b.points,'Unresolved playoff seeding tie');
 }
 return ranked.slice(0,policy.playoffTeams).map(r=>r.roster);
}
export function loadCertifiedPostseason({policy,matchups,identity,archive}){
 assert.equal(archive.schema,'fellas-postseason-observation-archive-v1');
 assert.equal(archive.year,policy.year);assert.equal(archive.league,policy.league);
 const qualifiers=derivePostseasonSeeds({policy,matchups,identity});
 assert.deepEqual(archive.qualifiers,qualifiers,'Archived seeds disagree with finalized regular season');
 const receipt=certifyPostseason({policy,qualifiers,throughWeek:archive.throughWeek,observations:archive.observations});
 assert.deepEqual(archive.receipt,receipt,'Stored certification differs from replay');
 const names=new Map(identity.filter(r=>r.year===policy.year).map(r=>[Number(r.roster),r.manager]));
 return {...receipt,managers:Object.fromEntries(names)};
}
export function installPostseasonTables(db,receipt){
 db.exec(`
 CREATE TABLE postseason_certification(year INTEGER PRIMARY KEY,through_week INTEGER NOT NULL,complete INTEGER NOT NULL CHECK(complete IN(0,1)),evidence_hash TEXT NOT NULL,payload TEXT NOT NULL);
 CREATE TABLE postseason_score(year INTEGER NOT NULL,week INTEGER NOT NULL,roster TEXT NOT NULL,points REAL NOT NULL,PRIMARY KEY(year,week,roster),FOREIGN KEY(year,roster) REFERENCES identity(year,roster));
 CREATE TABLE postseason_lineup(year INTEGER NOT NULL,week INTEGER NOT NULL,roster TEXT NOT NULL,slot INTEGER NOT NULL,player_id TEXT NOT NULL,points REAL NOT NULL,PRIMARY KEY(year,week,roster,slot),FOREIGN KEY(year,week,roster) REFERENCES postseason_score(year,week,roster));
 CREATE TABLE postseason_championship_game(year INTEGER NOT NULL,id TEXT NOT NULL,week INTEGER NOT NULL,round TEXT NOT NULL,home TEXT NOT NULL,away TEXT NOT NULL,winner TEXT NOT NULL,payload TEXT NOT NULL,PRIMARY KEY(year,id),FOREIGN KEY(year,week,home) REFERENCES postseason_score(year,week,roster),FOREIGN KEY(year,week,away) REFERENCES postseason_score(year,week,roster));
 `);
 if(!receipt)return;
 const {year,throughWeek,projection,evidenceHash}=receipt;
 db.prepare('INSERT INTO postseason_certification VALUES (?,?,?,?,?)').run(year,throughWeek,Number(projection.complete),evidenceHash,JSON.stringify({qualifiers:receipt.qualifiers,managers:receipt.managers,consolation:projection.consolation,champion:projection.champion}));
 const score=db.prepare('INSERT INTO postseason_score VALUES (?,?,?,?)');
 for(const r of receipt.weeklyScores)score.run(year,r.week,String(r.roster),r.points);
 const lineup=db.prepare('INSERT INTO postseason_lineup VALUES (?,?,?,?,?,?)');
 for(const r of receipt.lineups)for(const [i,id] of r.starters.entries())lineup.run(year,r.week,String(r.roster),i+1,id,r.points[i]);
 const game=db.prepare('INSERT INTO postseason_championship_game VALUES (?,?,?,?,?,?,?,?)');
 for(const g of projection.games)game.run(year,g.id,g.week,g.round,String(g.home),String(g.away),String(g.winner),JSON.stringify(g));
 assert.equal(db.prepare('SELECT count(*) AS n FROM postseason_score').get().n,receipt.weeklyScores.length);
 assert.equal(db.prepare('SELECT count(*) AS n FROM postseason_championship_game').get().n,projection.games.length);
}
export function exportPostseasonFromCentral(db){
 const seasons=db.prepare('SELECT * FROM postseason_certification ORDER BY year').all().map(r=>{
  const m=JSON.parse(r.payload),name=id=>m.managers[id];
  const scores=db.prepare('SELECT week,roster,points FROM postseason_score WHERE year=? ORDER BY week,roster').all(r.year);
  const games=db.prepare('SELECT payload FROM postseason_championship_game WHERE year=? ORDER BY week,id').all(r.year).map(x=>{const g=JSON.parse(x.payload);return {...g,homeManager:name(g.home),awayManager:name(g.away),winnerManager:name(g.winner)}});
  const standings=m.consolation.standings.map(s=>{
   const sum=scores.filter(x=>Number(x.roster)===s.roster).reduce((n,x)=>n+Math.round(x.points*100),0)/100;
   assert.equal(sum,s.points,'Central consolation total mismatch');
   return {...s,manager:name(s.roster)};
  });
  return {year:r.year,throughWeek:r.through_week,complete:Boolean(r.complete),evidenceHash:r.evidence_hash,qualifiers:m.qualifiers.map((roster,i)=>({seed:i+1,roster,manager:name(roster)})),games,champion:m.champion===null?null:name(m.champion),consolation:{...m.consolation,standings,lowestManagers:m.consolation.lowest.map(name)}};
 });
 return {schema:'fellas-central-current-postseason-v1',seasons};
}
