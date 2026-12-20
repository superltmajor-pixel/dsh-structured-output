import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, existsSync, mkdirSync, rmSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { analyze } from '../scripts/lib.mjs';

let checks = 0;
const check = (text, constraints, expected) => {
  const result = analyze(text, { category: 'simple', checks: constraints });
  assert.equal(result.pass, expected, JSON.stringify(result));
  checks += 1;
  return result;
};
check('结论：先核查。', { requireTable: true }, false);
check('结论：先核查。\n\n---\n\n风险：需验证。下一步：测试。', { requireTable: true }, false);
check('| 方案 | 成本 |\n| --- | --- |\n| A | 低 |', { requireTable: true }, true);
check('```md\n| A | B |\n| --- | --- |\n```', { requireTable: true }, false);
check('- A\n- B', { maxBullets: 0 }, false);
check('# A\n# B', { maxHeadings: 0 }, false);
check('abcde', { maxChars: 4 }, false);
check('这里未给限制。', { requireNextStep: true }, false);
check('这是结果。', { requireRisk: true }, false);
check('```js\n' + 'x\n'.repeat(15), { maxCodeBlockLines: 12 }, false);
check('~~~js\nx\n', {}, false);
check('```js\nx\n```', { maxCodeBlockLines: 1 }, true);
check('````md\n```js\nx\n```\n````', { maxCodeBlockLines: 3 }, true);
check('One sentence. Two sentences. Three sentences.', { maxSentences: 2 }, false);
check('用 [::-1]。需要注意的是，这会创建副本，大列表会多占内存。', {}, true);
assert.ok(check('需要注意的是，应先备份。', {}, true).warnings.length > 0);
// requireConclusion is warning-only by design (README:25): a missing cue must NOT fail the
// answer, but detection itself is worth verifying — otherwise this test would pass even if
// the cue check were deleted.
assert.ok(!check('建议：选 Postgres。', { requireConclusion: true }, true).warnings.some((w) => w.includes('未识别结论标记')));
assert.ok(check('Postgres 更适合并发写入。', { requireConclusion: true }, true).warnings.some((w) => w.includes('未识别结论标记')));
assert.ok(check('没有风险。', { requireRisk: true }, true).warnings.some((w) => w.includes('必须复核')));

const root = fileURLToPath(new URL('../', import.meta.url));
const temp = mkdtempSync(join(tmpdir(), 'dsh-evaluation-check-'));
const put = (name, value) => { const p = join(temp, name); writeFileSync(p, typeof value === 'string' ? value : JSON.stringify(value)); return p; };
const run = (script, args) => spawnSync(process.execPath, [join(root, 'scripts', script), ...args], { encoding: 'utf8' });
try {
  const a = join(temp, 'a'), b = join(temp, 'b');
  mkdirSync(a); mkdirSync(b);
  const questions = put('questions.json', { cases: [{ id: 'simple-01', prompt: '回答问题。' }, { id: 'code-01', question: '给代码。' }] });
  for (const dir of [a, b]) {
    writeFileSync(join(dir, 'simple-01.md'), '# 结论\n\n正文。');
    writeFileSync(join(dir, 'code-01.md'), '完整答案。');
  }
  const out = join(temp, 'out');
  const args = ['--a', a, '--b', b, '--questions', questions, '--out', out, '--seed', '7'];
  let result = run('ab.mjs', args);
  assert.equal(result.status, 0, result.stderr);
  const input = readFileSync(join(out, 'pairwise-input.md'), 'utf8');
  assert.ok(input.includes('用户：回答问题。') && input.includes('# 结论'));
  const originalMap = readFileSync(join(out, 'pairwise-map.json'), 'utf8');
  checks += 2;
  // Missing answers must not produce a reduced map or overwrite previous artifacts.
  unlinkSync(join(b, 'code-01.md'));
  result = run('ab.mjs', args);
  assert.notEqual(result.status, 0);
  assert.equal(readFileSync(join(out, 'pairwise-map.json'), 'utf8'), originalMap);
  const freshOut = join(temp, 'fresh-out');
  result = run('ab.mjs', [...args, '--out', freshOut]);
  assert.notEqual(result.status, 0);
  assert.equal(existsSync(freshOut), false);
  checks += 2;
  writeFileSync(join(b, 'code-01.md'), '');
  assert.notEqual(run('ab.mjs', [...args, '--out', freshOut]).status, 0);
  assert.equal(existsSync(freshOut), false);
  checks += 1;
  const reducedMap = put('reduced.json', { 'simple-01': { 甲: 'A', 乙: 'B' } });
  const j1 = put('j1.json', { 'simple-01': '平' });
  const j2 = put('j2.json', { 'simple-01': '平' });
  const gateArgs = ['--map', reducedMap, '--scores', j1, j2, '--candidate', 'B'];
  assert.equal(run('ab-gate.mjs', gateArgs).status, 2); // Requires canonical list.
  assert.equal(run('ab-gate.mjs', [...gateArgs, '--questions', questions]).status, 2); // Missing expected case.
  checks += 2;
  console.log(`evaluation-check ok · ${checks} regression scenarios (offline, not model-quality proof)`);
} finally {
  rmSync(temp, { recursive: true, force: true });
}
