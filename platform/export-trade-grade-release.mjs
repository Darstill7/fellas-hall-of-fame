import fs from 'node:fs';import assert from 'node:assert/strict';import {classifySide,validateTradeGrades} from '../assets/trade-grade-release.mjs';
const p=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));assert.equal(p.schema,'fellas-trade-grade-preview-v1');assert.equal(p.rows.length,118);
const review=new Map(p.review.rows.map(r=>[r.id+':'+r.manager,r]));
const d={...p,schema:'fellas-central-trade-grades-v1',status:'QUALIFIED_MODEL_GRADES',rows:p.rows.map(r=>({...r,classification:classifySide(r,review.get(r.id+':'+r.manager))}))};
validateTradeGrades(d);fs.writeFileSync(process.argv[3],JSON.stringify(d,null,2)+'\n');console.log('Qualified grade counts '+JSON.stringify(Object.fromEntries([...new Set(d.rows.map(r=>r.classification))].map(c=>[c,d.rows.filter(r=>r.classification===c).length]))));
