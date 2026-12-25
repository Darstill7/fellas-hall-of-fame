import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gameHash,selectedGame,decisionURL,playoffSummary} from '../assets/profile-navigation.mjs';
import {fellasLeague} from '../assets/league-config.mjs';

const read=key=>JSON.parse(readFileSync(new URL('../data/fellas-central-'+key+'.json',import.meta.url)));
const career=read('career-v1'),ledger=read('matchups-v1'),guide=read('season-guide-v1');
const board=read('shitter-bowl-'+fellasLeague.season);
const seeds=guide[board.year].standings.map(s=>s.name);
let games=0,records=0,grades=0;
for(const manager of fellasLeague.managers){
 const m=career.managers.find(r=>r.manager===manager);
 const rows=ledger.games.filter(g=>g.stage==='regular'&&[g.home,g.away].includes(manager));
 assert.equal(rows.length,m.regular.games);
 for(const g of rows){
  assert.equal(selectedGame(gameHash(g),rows),g);
  games++;
 }
 for(const record of [m.bestWeek,m.biggestWin,m.closestWin,m.closestLoss].filter(Boolean)){
  const g=selectedGame(gameHash(record),rows);
  assert.equal(g.id,record.id);
  assert.equal(g.home===manager?g.away:g.home,record.opponent);
  records++;
 }
 for(const {year} of m.annual){
  const url=decisionURL(manager,year);
  if(year<2020){assert.equal(url,null);continue}
  const params=new URLSearchParams(url.split('#')[1]);
  assert.equal(params.get('gm'),manager);
  assert.equal(params.get('year'),String(year));
  assert.equal(params.get('view'),'profile');
  grades++;
 }
 assert.equal(selectedGame('#seasons/2026/99',rows),undefined);
 assert.equal(selectedGame('#seasons/2026/1xxx',rows),undefined);
 const summary=playoffSummary(board,seeds,manager).join(' ');
 assert(!/undefined|null|NaN/.test(summary));
 const bowl=board.rows.find(r=>r.manager===manager);
 if(bowl?.total!=null) assert(summary.includes(bowl.total.toFixed(2)));
 for(const round of board.rounds.slice(-1)){
  const game=round.games.find(g=>[g.home,g.away].includes(manager));
  if(game)assert(summary.includes(game.home===manager?game.away:game.home));
 }
}
assert.throws(()=>playoffSummary({...board,throughWeek:99},seeds,seeds[0]));
console.log({games,records,grades,profiles:seeds.length});
