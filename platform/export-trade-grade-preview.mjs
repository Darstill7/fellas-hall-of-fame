// Development-only projection. No official grades or ranking authorization.
import fs from 'node:fs';
import assert from 'node:assert/strict';
const report=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
assert.equal(report.status,'EXPERIMENTAL_NOT_FOR_PUBLICATION');
assert.equal(report.rows.length,118);
assert(report.rows.every(r=>r.officialGrade===null));
const rows=report.rows.map(r=>({id:r.id,year:r.year,manager:r.manager,kind:r.kind,throughWeek:r.throughWeek,transactionWeek:r.transactionWeek,provisional:r.provisional,candidate:r.candidate,points:r.points,starts:r.starts,utility:r.utility,keeperBonus:r.keeperBonus,postseason:r.postseason,assetBasis:r.assetBasis,regularMarginSensitiveWeeks:r.regularMarginSensitiveWeeks,blockers:r.blockers,explanation:r.explanation,cashScenario:r.cashScenario??null,assetSensitivity:r.assetSensitivity,postseasonSensitivity:r.postseasonSensitivity,inclusiveBoundaryScenario:r.inclusiveBoundaryScenario,officialGrade:null}));
const preview={schema:'fellas-trade-grade-preview-v1',status:'EXPERIMENTAL_NOT_FOR_PUBLICATION',summary:report.summary,rows,bangers:report.bangers,managers:report.managerCandidates,seasonManagers:report.seasonManagers,headToHead:report.headToHead,review:report.review};
fs.writeFileSync(process.argv[3],JSON.stringify(preview,null,2)+'\n');
