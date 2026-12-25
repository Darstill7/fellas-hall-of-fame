import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {recordLeaders,filterRecords,archivedRanking,recordEvidence} from '../assets/record-book-v30.mjs';
import {normalizeManager} from '../assets/league-config.mjs';

const read=name=>JSON.parse(readFileSync(new URL('../data/'+name+'.json',import.meta.url)));
const archive=read('expanded_records_verified_v1');
const ledger=read('fellas-central-matchups-v1').games.filter(g=>g.stage==='regular');
const rows=recordLeaders(archive);
assert.equal(rows.length,archive.categoryCount);
let gameLinks=0,entries=0,cutoffTies=0;
for(const c of archive.categories){
 const expected=[...new Set(c.leaders.filter(r=>r.rank===1).map(r=>normalizeManager(r.manager)))];
 const summary=rows.find(x=>x.key===c.key);
 assert.deepEqual(summary.holders,expected);
 for(const holder of expected)assert(filterRecords(rows,c.label,c.group,holder).includes(summary));
 const ranked=archivedRanking(archive,c.key);
 if(ranked.rows.filter(r=>r.rank<=10).length>10)cutoffTies++;
 for(const row of ranked.rows){
  entries++;
  const link=recordEvidence(row,c);
  if(link?.[1]!=='View game')continue;
  const manager=normalizeManager(row.manager);
  const {year,week,opponent,points,opponentPoints}=row.evidence;
  const g=ledger.find(g=>g.year===year&&g.week===week&&[g.home,g.away].includes(manager));
  assert(g,link[0]);
  const home=g.home===manager;
  assert.equal(home?g.away:g.home,normalizeManager(opponent));
  assert.equal(home?g.homeScore:g.awayScore,points);
  assert.equal(home?g.awayScore:g.homeScore,opponentPoints);
  assert(link[0].endsWith('manager='+manager+'#seasons/'+year+'/'+week));
  gameLinks++;
 }
}
assert(gameLinks>0);
assert.deepEqual(filterRecords(rows,'','','Tom'),filterRecords(rows,'','','Thommy'));
assert.equal(filterRecords(rows,'no-category-with-this-name','','').length,0);
console.log({categories:rows.length,shared:rows.filter(r=>r.holders.length>1).length,entries,gameLinks,cutoffTies});
