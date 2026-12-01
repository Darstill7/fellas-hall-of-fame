// Shared chronological streak primitives. Gaps, ties and season boundaries never silently extend a run.
export function resultRuns(history){
 const rows=[...history].sort((a,b)=>a.week-b.week),runs=[];
 for(const row of rows){
  if(!Number.isInteger(row.week)||row.week<1||!['W','L','T'].includes(row.result))throw Error('Invalid streak receipt');
  const prior=runs.at(-1);
  if(prior&&row.week<=prior.end)throw Error('Duplicate streak week');
  if(prior&&prior.result===row.result&&row.week===prior.end+1){prior.end=row.week;prior.length++}
  else runs.push({result:row.result,start:row.week,end:row.week,length:1});
 }
 return runs;
}
export function currentResultStreak(history){const run=resultRuns(history).at(-1);return run?run.result+run.length:null;}
export function openingLosses(history){const run=resultRuns(history)[0];return run?.start===1&&run.result==='L'?run.length:0;}
