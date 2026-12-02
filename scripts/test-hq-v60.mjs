import assert from 'node:assert/strict';import fs from 'node:fs';
const html=fs.readFileSync('index.html','utf8'),css=fs.readFileSync('assets/league-hq-v40.css','utf8'),js=fs.readFileSync('assets/home-app-v3.mjs','utf8');
assert(html.includes('hq-v60'));assert(html.indexOf('id="my-team-section"')<html.indexOf('id="news"'));assert(html.indexOf('id="news"')<html.indexOf('id="hq40-now"'));
assert.match(html,/<details class="hq60-history-fold"><summary>From the archives<\/summary>/);
for(const id of ['my-manager','my-team','hq40-history','hq40-competition','conditional-record-watch','standings','matchups','more'])assert(html.includes('id="'+id+'"'),id);
assert.match(css,/\.hq-v60:not\(\.home-overview\) \.hq60-quick-links/);
assert.match(js,/data-hq60-records/);assert.match(js,/hq60-next/);
console.log('PASS: clean HQ hierarchy, archived discovery disclosure, preserved data hosts and personal links');
