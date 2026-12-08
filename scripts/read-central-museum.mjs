// Shared Node-side reader for the central Museum projection. No legacy scoring fallback.
import fs from 'node:fs';
import assert from 'node:assert/strict';
export const centralMuseumPath='assets/fellas-trade-museum-data.js';
export function readCentralMuseum(){
 const raw=fs.readFileSync(centralMuseumPath,'utf8');
 const prefix='/* Generated from the central Fellas database; do not edit. */\nwindow.FELLAS_TRADE_MUSEUM=';
 assert(raw.startsWith(prefix)&&raw.endsWith(';\n'));
 const rows=JSON.parse(raw.slice(prefix.length,-2));
 assert.equal(rows.length,58);
 assert(rows.every(t=>t.comparison_status==='central_attribution'&&t.sides.every(s=>!Object.hasOwn(s,'raw_starter_points'))),'Central attribution export required');
 return rows;
}
