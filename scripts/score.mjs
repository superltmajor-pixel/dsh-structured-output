#!/usr/bin/env node
// Score one answer against one case.
// usage: node scripts/score.mjs <caseId> <answer.md>
import { readFileSync } from 'node:fs';
import { analyze, formatReport } from './lib.mjs';

const [, , id, file] = process.argv;
if (!id || !file) {
  console.error('usage: node scripts/score.mjs <caseId> <answer.md>');
  process.exit(2);
}

const cases = JSON.parse(readFileSync(new URL('../cases/cases.json', import.meta.url), 'utf8')).cases;
const testCase = cases.find((c) => c.id === id);
if (!testCase) {
  console.error(`unknown case: ${id}`);
  process.exit(2);
}

const result = analyze(readFileSync(file, 'utf8'), testCase);
console.log(formatReport(id, result));
process.exit(result.pass ? 0 : 1);
