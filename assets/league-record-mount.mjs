import {loadUnifiedOwnership} from './unified-ownership-source.mjs';
import {loadLeagueData} from './league-data.mjs';
import {indexRecords,showIndex} from './league-record-index.mjs';
let pending;
export function loadIndex(){
 return pending??=Promise.all([loadUnifiedOwnership(),loadLeagueData('expandedRecords')]).then(([data,archive])=>indexRecords(data,archive));
}
const root=document.getElementById('league-index');
if(root)loadIndex().then(rows=>showIndex(root,rows)).catch(error=>{
 root.querySelector('[role=status]').textContent='League index unavailable. Browse the collections below.';
 console.error(error);
});
