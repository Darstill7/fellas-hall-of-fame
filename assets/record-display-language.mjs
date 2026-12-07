// Presentation only: stable canonical IDs, statistical definitions and marks are unchanged.
export function recordDisplayTitle(c){
 const id=String(c.id??''),raw=String(c.title??''),high=c.direction!=='low',extreme=high?'Highest':'Lowest',quantity=high?'Most':'Fewest';
 let m=id.match(/^champion-(championship|semifinal)-(qb|rb|wr|te|def)-(individual-starter|position-group)-(max|min)$/);
 if(m)return extreme+' '+m[2].toUpperCase()+(m[3]==='position-group'?' combined':'')+' score in '+(m[1]==='championship'?'a championship win':'a semifinal win by the eventual champion');
 m=id.match(/^player-champion-(championship|semifinal)-(qb|rb|wr|te|def|score)-(max|min)$/);
 if(m)return extreme+' '+(m[2]==='score'?'player':m[2].toUpperCase())+' score in '+(m[1]==='championship'?'a championship win':'a semifinal win by the eventual champion');
 m=id.match(/^(qb|rb|wr|te|def)-(.+)-(max|min)$/);
 if(m){const p=m[1].toUpperCase(),kind=m[2];const labels={
 'completed-season-average':extreme+' average '+p+' score in a completed season',
 'completed-season-total':extreme+' total '+p+' points in a completed season',
 'consecutive-weekly-titles':'Longest streak of weekly '+p+' scoring titles',
 'highest-position-score-in-loss':'Highest '+p+' score in an overall matchup loss',
 'individual-starter':extreme+' individual '+p+' score',
 'position-group':extreme+' combined '+p+' score',
 'largest-head-to-head-position-edge':'Largest '+p+' scoring advantage over an opponent',
 'largest-team-scoring-share':'Largest '+p+' share of positive team scoring',
 'observed-career-average':extreme+' observed career average at '+p,
 'observed-career-total':'Most observed career '+p+' points',
 'season-weekly-titles':'Most weekly '+p+' scoring titles in a completed season',
 'weekly-scoring-titles':'Most weekly '+p+' scoring titles'
 };if(labels[kind])return labels[kind]}
 const labels={
 'draft-peer-return-max':'Best draft return relative to round and position peers',
 'draft-peer-return-min':'Worst draft return relative to round and position peers',
 'keeper-pair-median-edge-max':'Best keeper pair scoring relative to positional starter medians',
 'keeper-pair-median-edge-min':'Worst keeper pair scoring relative to positional starter medians',
 'keeper-pair-points-max':'Most observed points from a keeper pair',
 'keeper-pair-points-min':'Fewest observed points from a keeper pair',
 'keeper-pair-starts-max':'Most observed starts from a keeper pair',
 'keeper-pair-starts-min':'Fewest observed starts from a keeper pair',
 'keeper-single-points-max':'Most observed points from one keeper',
 'keeper-single-points-min':'Fewest observed points from one keeper',
 'keeper-late-round-points':'Most observed keeper points at a round 10 or later cost',
 'lineup-career-efficiency-max':'Highest observed career average lineup efficiency',
 'lineup-career-efficiency-min':'Lowest observed career average lineup efficiency',
 'lineup-season-efficiency-max':'Highest observed season average lineup efficiency',
 'lineup-season-efficiency-min':'Lowest observed season average lineup efficiency',
 'lineup-career-mean-gap-max':'Largest average career gap from the observed optimal lineup',
 'lineup-career-mean-gap-min':'Smallest average career gap from the observed optimal lineup',
 'lineup-season-mean-gap-max':'Largest average season gap from the observed optimal lineup',
 'lineup-season-mean-gap-min':'Smallest average season gap from the observed optimal lineup',
 'lineup-career-correctable-loss-count-max':'Most career losses with a winning observed roster optimum',
 'lineup-season-correctable-loss-count-max':'Most season losses with a winning observed roster optimum',
 'lineup-week-optimum-max':'Highest hypothetical score from an observed roster',
 'player-champion-title-starts':'Most championship-winning finals started',
 'player-champion-run-career-points':'Most observed career points in championship runs',
 'player-champion-run-career-starts':'Most observed career starts in championship runs'
 };if(labels[id])return labels[id];
 m=id.match(/^keeper-position-(qb|rb|wr|te)-points$/);if(m)return 'Most observed keeper points at '+m[1].toUpperCase();
 if(id.startsWith('faab-'))return raw.replace(/^Fewest winning FAAB expenditure/,'Lowest winning FAAB expenditure').replace(/^Most (observed career )?winning FAAB expenditure/,'Highest $1winning FAAB expenditure');
 if(id.startsWith('transaction-'))return raw.replace('completed transaction participations','completed transactions participated in').replace('trade participations','trades participated in').replace('nontrade','non-trade');
 return raw;
}
export function managerRecordContext(c){
 const marks=(c.personalBests??[]).filter(r=>r.rank===1);
 return [...new Set(marks.filter(r=>Number.isInteger(r.year)).map(r=>r.year+(Number.isInteger(r.week)&&r.week>0?' · Week '+r.week:'')))].join(' / ');
}
export function playerRecordContext(c){
 const marks=(c.rankings??[]).filter(r=>r.rank===1);
 const labels=[...new Set(marks.flatMap(r=>(r.evidence??[]).filter(e=>Number.isInteger(e.year)&&Number.isInteger(e.week)).map(e=>e.year+' · Week '+e.week+' · '+e.manager)))];
 return labels.length<=2?labels.join(' / '):labels.length+' qualifying starts · see rankings';
}
