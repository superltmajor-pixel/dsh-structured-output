#!/usr/bin/env node
// Batch-score captured model outputs placed in cases/outputs/<id>.md.
// This script never calls a model; capture answers first (any client), then run.
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { analyze, formatReport } from './lib.mjs';

const root = new URL('../', import.meta.url);
const cases = JSON.parse(readFileSync(new URL('cases/cases.json', root), 'utf8')).cases;
const outputs = fileURLToPath(new URL('cases/outputs/', root));

// ids become file names under cases/outputs/. Reject anything that could escape that
// directory or that the id-pattern in cases.json forbids, so a stray "../x" cannot read
// an arbitrary file (and `#`/`?` cannot silently truncate the path).
const SAFE_ID = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

let scored = 0;
let passed = 0;
let missing = 0;
const failed = [];
const invalid = [];

for (const testCase of cases) {
  if (typeof testCase.id !== 'string' || !SAFE_ID.test(testCase.id) || testCase.id.includes('..')) {
    invalid.push(String(testCase.id));
    continue;
  }
  const file = join(outputs, `${testCase.id}.md`);
  if (!existsSync(file)) {
    missing += 1;
    continue;
  }
  const result = analyze(readFileSync(file, 'utf8'), testCase);
  scored += 1;
  if (result.pass) passed += 1;
  else failed.push(testCase.id);
  console.log(formatReport(testCase.id, result));
}

if (invalid.length > 0) console.log(`非法用例 id（跳过，无法安全拼成文件名）：${invalid.join(', ')}`);
console.log(`\n${passed}/${scored} pass · ${missing} missing · ${cases.length} cases total`);
if (scored === 0) console.log('把各用例模型输出写到 cases/outputs/<id>.md 后重跑。');
if (failed.length > 0) console.log(`未通过：${failed.join(', ')}`);
process.exit(scored === 0 || missing > 0 || invalid.length > 0 || passed < scored ? 1 : 0);
