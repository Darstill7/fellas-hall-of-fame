import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {loadLeagueData} from '../assets/league-data.mjs';
import {postseasonIndex,compareStats} from '../assets/player-playoffs.mjs';
globalThis.fetch=async url=>new Response(readFileSync(url));
const [index,box,source,brackets,career]=await Promise.all(['playerPostseason','championshipBoxscores','titleStarts','playoffBrackets','playerCareerPreview'].map(loadLeagueData));
assert.equal(index.games.length,30);
assert.equal([...index.byPlayer.values()].flat().length,540);
for(const g of box.games){
 const game=index.games.find(r=>r.year===g.year&&r.week===g.week&&r.winner===g.champion);
 assert(game);
 const team=game.sides.find(t=>t.manager===g.champion);
 assert.equal(team.score,g.score);
 assert.deepEqual(team.starters.map(([id,pts])=>[index.players.get(id).name,pts]).sort(),g.starters.map(x=>[x.name,x.points]).sort());
}
for(const [id,player] of index.players){
 const rows=index.byPlayer.get(id)??[];
 const stats=compareStats(player,index,null);
 assert.equal(stats[3],rows.length);
 assert.equal(compareStats(player,index,2026)[3],null);
}
for(const mutate of [s=>s.games.pop(),s=>s.games[0].sides[0].starters[0][1]++,s=>s.games[0].sides[0].starters[0][0]='unknown',s=>s.games[0].sides.reverse()]){
 const copy=structuredClone(source);mutate(copy);assert.throws(()=>postseasonIndex(copy,brackets,career));
}
console.log(index.byPlayer.size,'playoff players /',index.players.size,'total /',box.games.length,'champion lineups');
