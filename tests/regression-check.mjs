// Targeted regressions for the metric fixes: code excluded from prose metrics, table rows
// not counted as sentences, file refs only from prose, unsafe case ids rejected by eval and
// case-lint. Offline and deterministic; no model or network.
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, mkdirSync, copyFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { analyze, stats } from '../scripts/lib.mjs';

let checks = 0;
const root = fileURLToPath(new URL('../', import.meta.url));
const temp = mkdtempSync(join(tmpdir(), 'dsh-output-regression-'));
const ok = (cond, label) => { assert.ok(cond, label); checks += 1; };
try {
  // Code block does not inflate maxChars: 6-char prose + 70 lines of code.
  const codeHeavy = '结论：用 A。\n\n```js\n' + 'const x = 1;\n'.repeat(70) + '```';
  ok(analyze(codeHeavy, { checks: { maxChars: 20 } }).pass, 'code block must not count toward maxChars');
  ok(stats(codeHeavy).chars <= 20, 'chars must be measured on prose only');

  // A required table with many rows must not blow maxSentences.
  const rows = Array.from({ length: 20 }, (_, i) => `| 行${i} | 值${i} |`).join('\n');
  const tabled = `结论：选 A。\n\n| 维度 | 值 |\n| --- | --- |\n${rows}\n\n风险：无。下一步：压测。`;
  const t = analyze(tabled, { checks: { requireTable: true, maxSentences: 6, requireRisk: true, requireNextStep: true } });
  ok(t.pass, `table rows must not count as sentences: ${JSON.stringify(t.violations)}`);
  ok(stats(tabled).tables === 1, 'stats.tables must count tables, not pipe-bearing rows');

  // A filename that appears only inside a code block must not satisfy requireFileRef.
  const codeOnly = '```js\nimport x from "./util.js";\n```\n\n再看这段。下一步：测试。';
  ok(analyze(codeOnly, { checks: { requireFileRef: true } }).violations.some((v) => v.includes('文件')), 'code-only filename must not satisfy requireFileRef');
  ok(analyze('改 parser.py:40 后重试。下一步：测试。', { checks: { requireFileRef: true } }).pass, 'prose filename must satisfy requireFileRef');

  // eval.mjs must reject an id that would escape cases/outputs.
  const evalRoot = join(temp, 'eval');
  for (const dir of ['scripts', 'cases/outputs']) mkdirSync(join(evalRoot, dir), { recursive: true });
  for (const file of ['eval.mjs', 'lib.mjs']) copyFileSync(join(root, 'scripts', file), join(evalRoot, 'scripts', file));
  writeFileSync(join(evalRoot, 'cases/cases.json'), JSON.stringify({ cases: [
    { id: '../escape', category: 'simple', checks: {} },
    { id: 'simple-01', category: 'simple', checks: {} },
  ] }));
  writeFileSync(join(evalRoot, 'cases/outputs/simple-01.md'), '8。');
  writeFileSync(join(evalRoot, 'escape.md'), '8。'); // sits one level up: must never be read
  const evalRun = spawnSync(process.execPath, [join(evalRoot, 'scripts/eval.mjs')], { encoding: 'utf8' });
  ok(evalRun.status !== 0, 'eval must fail when a case id is unsafe');
  ok(evalRun.stdout.includes('非法用例 id'), 'eval must name the rejected id');

  // case-lint must treat a malformed id as a hard error, and flag case-only collisions.
  const lintRun = spawnSync(process.execPath, [resolveLint(), '--file', writeCases(join(temp, 'bad-ids.json'), [
    { id: 'Bad_ID', prompt: 'p', checks: {} },
    { id: 'simple-01', prompt: 'p', checks: {} },
  ])], { encoding: 'utf8' });
  ok(lintRun.status === 1, 'case-lint must fail on a malformed id');
  const collide = spawnSync(process.execPath, [resolveLint(), '--file', writeCases(join(temp, 'collide.json'), [
    { id: 'simple-01', prompt: 'p', checks: {} },
    { id: 'Simple-01', prompt: 'p', checks: {} },
  ])], { encoding: 'utf8' });
  ok(collide.status === 1 && /仅大小写不同/.test(collide.stdout), 'case-lint must reject case-only id collisions');

  console.log(`regression-check ok · ${checks} checks (metric + path-safety regressions)`);
} finally {
  rmSync(temp, { recursive: true, force: true });
}

function resolveLint() { return join(root, 'scripts', 'case-lint.mjs'); }
function writeCases(path, cases) { writeFileSync(path, JSON.stringify({ schemaVersion: 1, cases })); return path; }
