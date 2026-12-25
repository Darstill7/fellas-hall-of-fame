import {buildFranchisePostseason} from './franchise-postseason.mjs';
import {fellasLeague} from './league-config.mjs';

export function scoreboard(board, ranked) {
  // Validating a consolation manager also checks cumulative totals and ties.
  buildFranchisePostseason(board, ranked, ranked.at(-1));
  const last = board.rounds.at(-1);
  return {
    preview: last.status === 'preview' ? last : null,
    final: board.rounds.find(r => r.week === board.throughWeek) ?? null,
    bowl: board.throughWeek ? [...board.rows].sort((a,b) => a.total-b.total) : []
  };
}

function node(tag, text, href) {
  const element = document.createElement(tag);
  element.textContent = text;
  if (href) element.href = href;
  return element;
}

function manager(name) {
  return node('a', name, 'managers/profile.html?manager=' + encodeURIComponent(name));
}

function roundBlock(round) {
  const block = node('div', '');
  const title = ['First round','Semifinals','Championship'][round.week-fellasLeague.regularSeasonWeeks-1];
  const final = round.status === 'final';
  block.append(node('h3', title + ' · Week ' + round.week + (final ? ' · Final' : ' · Preview')));
  for (const game of round.games) {
    const row = node('div', '');
    row.className = 'post-game';
    row.append(manager(game.home), node('strong', final ?
      game.homeScore.toFixed(2) + ' – ' + game.awayScore.toFixed(2) : 'vs'), manager(game.away));
    block.append(row);
  }
  return block;
}

function fill(host, data, home) {
  host.replaceChildren();
  if (data.preview) host.append(roundBlock(data.preview));
  if (data.final) host.append(roundBlock(data.final));
  if (!home && data.bowl.length) {
    const details = node('details','');
    details.append(node('summary','Shitter Bowl · Through Week ' + data.final.week),
      node('p','Cumulative points · Lowest total loses'));
    for (const r of data.bowl) {
      const row = node('div','');
      row.className = 'post-total';
      row.append(manager(r.manager),node('strong',r.total.toFixed(2)));
      details.append(row);
    }
    host.append(details);
  }
  const links = node('div','');
  links.className = 'post-links';
  links.append(node('a','Playoff center ›','analytics/playoff-race.html'),
    home ? node('a','All scores ›','#league-scores') : node('a','GM rankings ›','analytics/gm-report.html'));
  if (home) links.append(node('a','GM rankings ›','analytics/gm-report.html'));
  host.append(links);
}

export function mountScoreboard(d, load) {
  if (d.week !== fellasLeague.regularSeasonWeeks) return;
  const team = document.getElementById('my-team-section');
  const panel = document.querySelector('[data-league-panel="scores"]');
  if (!team || !panel) return;
  const home = node('div',''), scores = node('div','');
  home.className = 'post-board post-home';
  scores.className = 'post-board';
  team.prepend(home);
  panel.prepend(scores);
  document.getElementById('matchups-heading').textContent = 'Regular season · Week ' + d.week;
  document.getElementById('cutoff').textContent = 'Regular season through Week ' + d.week + ' · ' + fellasLeague.season;
  async function refresh() {
    for (const host of [home,scores]) host.replaceChildren(node('p','Checking playoff results…'));
    try {
      const data = scoreboard(await load('shitterBowl'+fellasLeague.season),d.standings.map(r=>r.name));
      const current = data.preview ?? data.final;
      document.getElementById('cutoff').textContent = fellasLeague.season + ' · Week ' + current.week +
        (data.preview ? ' preview' : ' final') + ' · Standings through Week ' + d.week;
      fill(home,data,true);
      fill(scores,data,false);
    } catch {
      for (const host of [home,scores]) {
        const retry = node('button','Retry');
        retry.type = 'button';
        retry.addEventListener('click',refresh);
        host.replaceChildren(node('p','Playoff results unavailable.'),retry,
          node('a','Playoff center ›','analytics/playoff-race.html'));
      }
    }
  }
  return refresh();
}
