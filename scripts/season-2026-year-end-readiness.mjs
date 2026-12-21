import assert from 'node:assert/strict';
import {readFileSync,appendFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {buildFranchisePostseason} from '../assets/franchise-postseason.mjs';
import {rosterNames} from './prepare-weekly-domain-evidence.mjs';

export function yearEndReadiness({board,regular,awards}){
 assert.equal(regular.teams.length,10);
 const ranked=[...regular.teams].sort((a,b)=>a.rank-b.rank).map((r,i)=>{assert.equal(r.rank,i+1);return rosterNames.get(r.roster)});
 assert.equal(awards.year,2026);assert.equal(awards.throughWeek,14);assert.equal(awards.regularGames,70);
 assert.equal(Object.keys(awards.awards).length,8);
 const states=ranked.map(n=>buildFranchisePostseason(board,ranked,n));
 const finals=board.rounds.filter(r=>r.status==='final');
 const completed=board.throughWeek===17;
 const champion=completed?states.find(r=>r.status==='2026 champion'):null;
 const runnerUp=completed?states.find(r=>r.status==='2026 runner-up'):null;
 if(completed)assert(champion&&runnerUp);
 const shitter=completed&&board.lowest.length===1?board.lowest[0]:null;
 const blockers=[];
 if(!completed)blockers.push('Awaiting verified Week 17 finals');
 if(completed&&!shitter)blockers.push('Commissioner ruling required on tied cumulative Shitter Bowl');
 if(awards.champion!==null)assert(completed&&awards.champion===ranked[champion.seed-1],'Premature or conflicting champion credit');
 blockers.push('Reconcile official final placements 1–10, including consolation and placement games');
 blockers.push('Regenerate and verify the historical playoff, career, record and award projections against final placement receipts');
 return {season:2026,regularGames:70,regularAwards:8,finalizedRounds:finals.length,verifiedTitleGames:finals.reduce((n,r)=>n+r.games.length,0),verifiedBowlScores:board.rows.reduce((n,r)=>n+r.scores.length,0),champion:champion?ranked[champion.seed-1]:null,runnerUp:runnerUp?ranked[runnerUp.seed-1]:null,shitter,blockers,archivePublication:'REVIEW_REQUIRED'};
}
if(import.meta.url===pathToFileURL(process.argv[1]).href){
 const read=p=>JSON.parse(readFileSync(p,'utf8'));
 const report=yearEndReadiness({board:read('data/fellas-central-shitter-bowl-2026.json'),regular:read('data-integrity/season-close/2026-week14.json'),awards:read('data/fellas-central-statistical-awards-v1.json').seasons.find(r=>r.year===2026)});
 console.log(JSON.stringify(report,null,2));
 if(process.env.GITHUB_STEP_SUMMARY)appendFileSync(process.env.GITHUB_STEP_SUMMARY,'## 2026 archive readiness\n\n'+[
  '- Regular-season games: '+report.regularGames,
  '- Regular-season statistical awards: '+report.regularAwards,
  '- Verified playoff rounds: '+report.finalizedRounds+'/3',
  '- Verified title games: '+report.verifiedTitleGames+'/5',
  '- Verified Shitter Bowl scores: '+report.verifiedBowlScores+'/12',
  '- Champion: '+(report.champion??'Pending'),
  '- Runner-up: '+(report.runnerUp??'Pending'),
  '- Shitter of the Year: '+(report.shitter??'Pending'),
  ...report.blockers.map(x=>'- Pending: '+x),
  '- Archive publication: review required'
 ].join('\n')+'\n');
}
