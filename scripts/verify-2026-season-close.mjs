// Independent end-of-season verification. Never promote live playoff scores here.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {rosterNames} from './prepare-weekly-domain-evidence.mjs';

const read = path => JSON.parse(readFileSync(path,'utf8'));
const receipt = read('data-integrity/season-close/2026-week14.json');
const domain = read('data-integrity/sleeper-sync-candidates/2026-domain-evidence-week14.json');
const cents = value => {
  assert(Number.isFinite(value));
  return Math.round(value * 100);
};
assert.equal(receipt.league, domain.league);
assert.equal(domain.week, 14);
assert.equal(domain.year, 2026);
assert.equal(domain.starterWeek.teams.length, 10);
assert.equal(receipt.teams.length, 10);
assert.equal(new Set(receipt.teams.map(t => t.roster)).size, 10);
const players = new Set();
for (const team of receipt.teams) {
  const row = domain.starterWeek.teams.find(t => t.roster === team.roster);
  assert.equal(row.players.length, 9);
  const byId = ([a],[b]) => a.localeCompare(b);
  assert.deepEqual(row.players.map(([id,,,points]) => [id,points]).sort(byId),
    [...team.starters].sort(byId), 'Starter mismatch for '+team.roster);
  let total = 0;
  for (const [id,points] of team.starters) {
    assert(!players.has(id), 'Duplicate starter '+id);
    players.add(id);
    total += cents(points);
  }
  assert.equal(total, cents(team.points));
}
for (const path of ['data/unified_record_book_2016_2026.json','data/fellas-central-matchups-v1.json']) {
  const games = read(path).games.filter(g => g.year === 2026 && g.stage === 'regular');
  assert.equal(games.length, 70, path+' must have 70 regular-season games');
  const results = receipt.teams.map(team => {
    const name = rosterNames.get(team.roster);
    assert(name);
    const rows = games.filter(g => [g.home,g.away].includes(name)).sort((a,b) => a.week-b.week);
    assert.equal(rows.length, 14, name);
    let wins = 0, losses = 0, pf = 0;
    rows.forEach((game,index) => {
      assert.equal(game.week, index+1, name);
      const home = game.home === name;
      const score = cents(home ? game.homeScore : game.awayScore);
      const against = cents(home ? game.awayScore : game.homeScore);
      pf += score;
      wins += Number(score > against);
      losses += Number(score < against);
      if (game.week === 14) {
        assert.equal(score, cents(team.points), name);
        assert.equal(home ? game.away : game.home, rosterNames.get(team.opponent), name);
      }
    });
    assert.deepEqual([wins,losses,pf],[team.wins,team.losses,cents(team.pointsFor)],name);
    return {rank:team.rank,wins,pf};
  });
  results.sort((a,b) => b.wins-a.wins || b.pf-a.pf);
  results.forEach((team,i) => assert.equal(team.rank,i+1,'Sleeper rank mismatch'));
}
console.log('2026 season close verified: 70 games, 90 finale starters, 10 standings and seeds.');
