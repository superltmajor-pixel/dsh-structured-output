import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { analyze } from '../scripts/lib.mjs';

const cases = JSON.parse(readFileSync(new URL('../cases/cases.json', import.meta.url), 'utf8')).cases;
const byId = new Map(cases.map((c) => [c.id, c]));

function check(id, file, wantPass) {
  const text = readFileSync(new URL(`../cases/samples/${file}`, import.meta.url), 'utf8');
  const result = analyze(text, byId.get(id));
  assert.equal(
    result.pass,
    wantPass,
    `${file}: expected pass=${wantPass}, got score=${result.score} (${result.violations.join('；')})`,
  );
  console.log(`${file}: score=${result.score} ${result.pass ? 'PASS' : 'FAIL'}`);
}

check('simple-01', 'simple-01.good.md', true);
check('simple-01', 'simple-01.bad.md', false);
check('complex-01', 'complex-01.good.md', true);
check('complex-01', 'complex-01.bad.md', false);
check('code-01', 'code-01.good.md', true);
check('code-01', 'code-01.bad.md', false);
check('emotional-01', 'emotional-01.good.md', true);
check('emotional-01', 'emotional-01.bad.md', false);

console.log('score-check ok');
