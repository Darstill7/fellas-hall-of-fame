import {loadLeagueData} from './league-data.mjs';
import {recordCategoryLabels} from './manager-record-ownership.mjs';
import {buildWeeklySpecialistCollections} from './weekly-specialist-records.mjs';
import {buildUnifiedOwnershipPreview} from './combined-record-ownership.mjs';
import {classifyOwnership} from './record-ownership-classification.mjs';
let pending;
export function loadUnifiedOwnership(){
 if(!pending)pending=Promise.all(['expandedRecords','certifiedMatchupRecords','legendaryRecords','postseasonRecords','matchups','scheduleLuck','championshipTradeAwards','tradeRevenge','careerRecords','seasonGuide','currentRosters'].map(key=>loadLeagueData(key))).then(([archive,certified,legendary,postseason,ledger,fortune,trade,revenge,career,guide,rosters])=>classifyOwnership(buildUnifiedOwnershipPreview({archive,certified,legendary,postseason,establishedLabels:recordCategoryLabels,weekly:buildWeeklySpecialistCollections(ledger),fortune,trade,revenge,names:career.managers.map(m=>m.manager),guide,currentMembers:rosters.teams.map(t=>t.manager)}))).catch(error=>{pending=undefined;throw error});
 return pending;
}
