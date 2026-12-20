import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync, mkdirSync, copyFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { analyze } from '../scripts/lib.mjs';
import { apply, CONTRACT } from '../index.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const temp = mkdtempSync(join(tmpdir(), 'dsh-output-safety-'));
let checks = 0;
function put(name, data) {
  const file = join(temp, name);
  writeFileSync(file, JSON.stringify(data));
  return file;
}
function run(script, args) {
  return spawnSync(process.execPath, [resolve(root, 'scripts', script), ...args], { encoding: 'utf8' });
}
function expect(label, script, args, status) {
  const completeArgs = script === 'ab-gate.mjs' && args.includes('--candidate')
    ? [...args, '--questions', join(temp, 'questions.json')] : args;
  const result = run(script, completeArgs);
  assert.equal(result.status, status, `${label}: ${result.stdout}\n${result.stderr}`);
  checks += 1;
  return result;
}
try {
  put('questions.json', { cases: [{ id: 'simple-01' }, { id: 'code-01' }] });
  const map = put('map.json', { 'simple-01': { 甲: 'A', 乙: 'B' }, 'code-01': { 甲: 'B', 乙: 'A' } });
  const j1 = put('j1.json', { 'simple-01': '平', 'code-01': '甲' });
  const j2 = put('j2.json', { 'simple-01': '平', 'code-01': '甲' });
  const base = ['--map', map, '--scores', j1, j2, '--candidate', 'B', '--json'];
  const passed = expect('candidate tie/win', 'ab-gate.mjs', base, 0);
  assert.equal(JSON.parse(passed.stdout).mode, 'non-regression');
  const tied1 = put('ties1.json', { 'simple-01': '平', 'code-01': '平' });
  const tied2 = put('ties2.json', { 'simple-01': '平', 'code-01': '平' });
  expect('all ties are not regression', 'ab-gate.mjs', ['--map', map, '--scores', tied1, tied2, '--candidate', 'B'], 0);
  expect('legacy preference winner', 'ab-gate.mjs', ['--map', map, '--scores', j1, j2, '--require-winner', 'B', '--max-ties', '0.5'], 0);
  const lose1 = put('loss1.json', { 'simple-01': '甲', 'code-01': '甲' });
  const lose2 = put('loss2.json', { 'simple-01': '甲', 'code-01': '甲' });
  expect('candidate loss', 'ab-gate.mjs', ['--map', map, '--scores', lose1, lose2, '--candidate', 'B'], 1);
  const conflict = put('conflict.json', { 'simple-01': '乙', 'code-01': '甲' });
  expect('conflict cannot hide loss as tie', 'ab-gate.mjs', ['--map', map, '--scores', lose1, conflict, '--candidate', 'B', '--min-agreement', '0'], 1);
  expect('one judge is insufficient', 'ab-gate.mjs', ['--map', map, '--scores', j1], 2);
  expect('duplicate judge file', 'ab-gate.mjs', ['--map', map, '--scores', j1, j1], 2);
  expect('invalid threshold', 'ab-gate.mjs', [...base, '--max-loss-rate', 'NaN'], 2);
  expect('unknown flag', 'ab-gate.mjs', [...base, '--silent-loss'], 2);
  const badJudges = {
    empty: {}, missing: { 'simple-01': '平' },
    unknown: { 'simple-01': '平', 'code-01': '甲', 'extra-01': '甲' },
    invalid: { 'simple-01': 'maybe', 'code-01': '甲' },
    absentWinner: [{ id: 'simple-01' }, { id: 'code-01', winner: '甲' }],
    duplicate: [{ id: 'simple-01', winner: '平' }, { id: 'simple-01', winner: '平' }, { id: 'code-01', winner: '甲' }],
  };
  for (const [name, data] of Object.entries(badJudges)) {
    const file = put(`${name}.json`, data);
    expect(name, 'ab-gate.mjs', ['--map', map, '--scores', file, j2], 2);
  }
  for (const data of [{}, [], { 'simple-01': { 甲: 'A', 乙: 'A' } }]) {
    const badMap = put('bad-map.json', data);
    expect('invalid map', 'ab-gate.mjs', ['--map', badMap, '--scores', j1, j2], 2);
  }
  for (const answer of ['', ' \n ', null, undefined, 42, {}]) {
    assert.equal(analyze(answer, { category: 'simple', checks: {} }).pass, false);
    checks += 1;
  }
  // Batch eval must fail on no captures, missing captures, or empty captures.
  const evalRoot = join(temp, 'eval-fixture');
  for (const dir of ['scripts', 'cases/outputs']) mkdirSync(join(evalRoot, dir), { recursive: true });
  for (const file of ['eval.mjs', 'lib.mjs']) copyFileSync(join(root, 'scripts', file), join(evalRoot, 'scripts', file));
  const evalCases = { cases: [{ id: 'simple-01', category: 'simple', checks: {} }, { id: 'simple-02', category: 'simple', checks: {} }] };
  writeFileSync(join(evalRoot, 'cases/cases.json'), JSON.stringify(evalCases));
  function checkEval(want) {
    const result = spawnSync(process.execPath, [join(evalRoot, 'scripts/eval.mjs')], { encoding: 'utf8' });
    assert.equal(result.status, want, result.stdout + result.stderr);
    checks += 1;
  }
  checkEval(1);
  writeFileSync(join(evalRoot, 'cases/outputs/simple-01.md'), '8。');
  checkEval(1);
  writeFileSync(join(evalRoot, 'cases/outputs/simple-02.md'), '');
  checkEval(1);
  writeFileSync(join(evalRoot, 'cases/outputs/simple-02.md'), '8。');
  checkEval(0);
  // Registration is reversible, scoped to this plugin, and does not mutate existing sections.
  for (const registryOrder of [undefined, 0, 123]) {
    const sections = new Map([['host:existing', { text: 'host rules' }]]);
    const hostSection = sections.get('host:existing');
    const service = { section(s) { sections.set(s.name, s); return () => sections.delete(s.name); } };
    if (registryOrder !== undefined) service.getSectionOrder = () => registryOrder;
    const dispose = apply({ systemPrompt: service });
    assert.equal(sections.get('local:structured-output').order, registryOrder ?? 9900);
    assert.ok(typeof CONTRACT === 'string' && CONTRACT.includes('表达方式') && CONTRACT.length > 200,
      'CONTRACT 必须是一段非空的真实准则（防止把导出与空串自比也判通过）');
    assert.equal(sections.get('local:structured-output').text, CONTRACT);
    dispose();
    assert.equal(sections.has('local:structured-output'), false);
    assert.equal(sections.get('host:existing'), hostSection);
    checks += 1;
  }
  console.log(`safety-check ok · ${checks} checks (synthetic validation, not model-quality proof)`);
} finally {
  rmSync(temp, { recursive: true, force: true });
}
