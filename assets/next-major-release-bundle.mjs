// Single release bundle validator; a failed projection invalidates the entire bundle.
import {validateScopedPreview} from './scoped-record-preview.mjs';
import {validatePlayerRecordPreview} from './player-record-preview.mjs';
import {validatePlayerCareer} from './dynamic-player-profile.mjs';
export const previewNames=Object.freeze({
 scopedRecordPreview:'fellas-central-scoped-record-preview-v1.json',
 historicalResearchPreview:'fellas-central-historical-research-preview-v1.json',
 playerRecordPreview:'fellas-central-player-record-preview-v1.json',
 playerCareerPreview:'fellas-central-player-career-preview-v1.json'
});
export function validateNextMajorBundle(bundle,certified){
 const m=bundle?.manifest,p=bundle?.projections,names=Object.values(previewNames).sort();
 if(bundle?.schema!=='fellas-next-major-website-bundle-v1'||m?.schema!=='fellas-next-major-preview-manifest-v1'||m.status!=='development-preview-not-published'||m.additionalCategories!==204||m.officialOwnershipCreditsAdded!==0||m.year!==certified.coverage.year||m.throughWeek!==certified.coverage.throughWeek||!p||JSON.stringify(Object.keys(p).sort())!==JSON.stringify(names)||JSON.stringify(m.files?.map(f=>f.name).sort())!==JSON.stringify(names))throw Error('Incomplete or stale research bundle');
 const manager=validateScopedPreview(p[previewNames.scopedRecordPreview],certified);
 const historical=validateScopedPreview(p[previewNames.historicalResearchPreview],certified,{historical:true});
 const player=validatePlayerRecordPreview(p[previewNames.playerRecordPreview],certified);
 const career=validatePlayerCareer(p[previewNames.playerCareerPreview],certified);
 if(new Set([...manager.categories,...historical.categories,...player.categories].map(c=>c.id)).size!==204)throw Error('Duplicate research bundle definitions');
 return {scopedRecordPreview:manager,historicalResearchPreview:historical,playerRecordPreview:player,playerCareerPreview:career};
}
