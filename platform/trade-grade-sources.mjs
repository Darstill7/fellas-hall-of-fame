import fs from 'node:fs';import crypto from 'node:crypto';import assert from 'node:assert/strict';
export const gradeSourcePaths=[
  "data-integrity/trade-grading-v2/historical-first-game-dates-full-v1.json",
  "data-integrity/trade-grading-v2/2021-postseason-provider-receipts-v1.json",
  "data-integrity/trade-grading-v2/historical-player-game-dates-v1.json",
  "data-integrity/trade-point-recalculations/2026-kickoff-evidence-through-week11.json",
  "data-integrity/trade-grading-v2/2023-2025-postseason-calibration-audit.json",
  "data-integrity/trade-grading-v2/2024-championship-bracket-calibration-audit.json",
  "data-integrity/trade-grading-v2/2021-tony-postseason-evidence.json",
  "data/championship_player_boxscores_2020_2025_v1.json",
  "data-integrity/faab-provider-receipts-2023.json",
  "data-integrity/trade-grading-v2/2023-research-input.json",
  "data-integrity/trade-grading-v2/faab-only-calibration-snapshot.json",
  "data/featured_trade_storylines_v1.json",
  "data/championship_trade_impact_receipts_2020_2025_v1.json"
];
export function loadTradeGradeSources(){
 const sources={},rows=[];
 for(const path of gradeSourcePaths){const bytes=fs.readFileSync(path);const sha=crypto.createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');sources[path]=sha;rows.push({path,sha,document:JSON.parse(bytes)});}
 const schedule=rows[0].document,playoffs=rows[1].document;
 assert.equal(Object.values(schedule.dates).reduce((n,w)=>n+Object.keys(w).length,0),84);assert(schedule.kickoffBounds);
 assert.equal(playoffs.games.length,3);assert.equal(playoffs.games.flatMap(g=>g.teams).length,30);assert(playoffs.games.every(g=>g.teams.every(t=>t.scoreReconciled)));
 return {sources,rows};
}
export function readTradeGradeSource(db,path){const row=db.prepare("SELECT payload FROM evidence WHERE domain='tradeGradeSource' AND json_extract(payload,'$.path')=?").get(path);assert(row,'Missing central grade source '+path);return JSON.parse(row.payload).document;}
