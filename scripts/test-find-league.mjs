import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {find,directory,gamesIndex} from '../assets/find-league.mjs';
import {selectedGame} from '../assets/profile-navigation.mjs';
const ledger=JSON.parse(readFileSync(new URL('../data/fellas-central-matchups-v1.json',import.meta.url)));
const regular=ledger.games.filter(g=>g.stage==='regular');
const games=gamesIndex(ledger);
assert.equal(games.length,regular.length);
let links=0;
for(const row of games){
 if(!row.href)continue;
 const url=new URL(row.href,'https://example.org/analytics/find.html');
 const manager=url.searchParams.get('manager');
 const game=selectedGame(url.hash,regular.filter(g=>[g.home,g.away].includes(manager)));
 assert.equal(row.title,game.home+' '+game.homeScore.toFixed(2)+' – '+game.away+' '+game.awayScore.toFixed(2));
 links++;
}
assert.deepEqual(find(games,'stilly vs tony 2026 W14'),find(games,'Tony Stilly Week 14 2026'));
assert.equal(find(games,'stilly vs tony 2026 W14').length,1);
assert.equal(find(games,'2026 week 1').length,5);
assert.equal(find(games,'2026 wk14').length,5);
assert.equal(find(games,'week 999').length,0);
assert.deepEqual(find(games,'Tom'),find(games,'Thommy'));
assert.ok(find(directory,'Tom','Managers').length);
assert.equal(find(directory,'trades')[0].href,'trade-museum.html');
assert.equal(find(directory,'scores','Managers').length,0);
assert.throws(()=>gamesIndex({games:[{stage:'regular'}]}));
console.log({games:games.length,links,directory:directory.length});
