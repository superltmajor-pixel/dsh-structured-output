#!/usr/bin/env node
// Validate the bundled external reference pack (structure + cross-refs).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const file = new URL('../references/2026-11-12/DSH结构化输出-参考样例.json', import.meta.url);
const data = JSON.parse(readFileSync(file, 'utf8'));
const ids = new Set(data.sources.map((s) => s.id));

assert.equal(data.sources.length, 21, 'expected 21 sources');
assert.equal(data.english_pairs.length, 8, 'expected 8 english pairs');
assert.ok(data.chinese_references.length >= 6, 'expected >=6 chinese references');
assert.equal(data.evaluation_references.length, 6, 'expected 6 evaluation references');
assert.equal(data.script_references.length, 3, 'expected 3 script references');
assert.equal(data.budget_references.length, 4, 'expected 4 budget references');
assert.ok(Array.isArray(data.limitations) && data.limitations.length >= 5, 'expected limitations');

for (const group of ['english_pairs', 'chinese_references', 'evaluation_references', 'script_references', 'budget_references']) {
  for (const item of data[group]) {
    if (item.source_id) assert.ok(ids.has(item.source_id), `${group}: unknown source ${item.source_id}`);
  }
}
for (const rule of data.structure_rules) assert.ok(ids.has(rule.source_id), 'structure rule: unknown source');

console.log(`reference-check ok · ${data.sources.length} sources · ${data.english_pairs.length} EN pairs · ${data.chinese_references.length} ZH refs`);
