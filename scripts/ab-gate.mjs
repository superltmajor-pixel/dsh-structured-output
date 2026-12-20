#!/usr/bin/env node
// CI 门槛：跑 aggregate --json，按阈值判定 A/B 结果是否“可信且方向明确”。
// 只做判定与退出码，不改任何内容。
//
// 用法：
//   node scripts/ab-gate.mjs --map out/pairwise-map.json --scores judge1.json judge2.json \
//     [--min-agreement 0.8] [--max-ties 0.4] [--require-winner A|B] [--json]
//     [--candidate A|B --questions questions.json]
//
// 退出码：0 通过；1 未通过（含原因）；2 参数/运行错误。

import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));

function parseArgs(argv) {
  const args = { map: null, scores: [], minAgreement: 0.8, maxTies: 0.4, requireWinner: null, candidate: null, maxLossRate: 0, json: false };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--json') { args.json = true; continue; }
    if (a === '--map') { args.map = argv[i + 1]; i += 1; continue; }
    if (a === '--questions') { args.questions = argv[i + 1]; i += 1; continue; }
    if (a === '--scores') continue;
    if (a === '--min-agreement') { args.minAgreement = Number(argv[i + 1]); i += 1; continue; }
    if (a === '--max-ties') { args.maxTies = Number(argv[i + 1]); i += 1; continue; }
    if (a === '--require-winner') { args.requireWinner = argv[i + 1]; i += 1; continue; }
    if (a === '--candidate') { args.candidate = argv[i + 1]; i += 1; continue; }
    if (a === '--max-loss-rate') { args.maxLossRate = Number(argv[i + 1]); i += 1; continue; }
    if (!a.startsWith('--')) { args.scores.push(a); continue; }
    throw new Error(`未知参数：${a}`);
  }
  if (!args.map) throw new Error('缺少 --map');
  if (args.scores.length < 2) throw new Error('门禁至少需要两份完整评审；单评委只能用于探索性汇总');
  if (!(args.minAgreement >= 0 && args.minAgreement <= 1)) throw new Error('--min-agreement 需在 0..1');
  if (!(args.maxTies >= 0 && args.maxTies <= 1)) throw new Error('--max-ties 需在 0..1');
  if (args.requireWinner !== null && !['A', 'B'].includes(args.requireWinner)) throw new Error('--require-winner 只能是 A 或 B');
  if (args.candidate !== null && !['A', 'B'].includes(args.candidate)) throw new Error('--candidate 只能是 A 或 B');
  if (!(args.maxLossRate >= 0 && args.maxLossRate <= 1)) throw new Error('--max-loss-rate 需在 0..1');
  if (args.maxLossRate !== 0 && !args.candidate) throw new Error('--max-loss-rate 需要 --candidate');
  if (args.candidate && !args.questions) throw new Error('无退步门禁需要 --questions 核对完整题单');
  return args;
}

function main() {
  let args;
  try {
    args = parseArgs(process.argv.slice(2));
  } catch (err) {
    console.error(String(err.message || err));
    process.exit(2);
  }

  // 先确认 map 可读，报错更直接
  try {
    const map = JSON.parse(readFileSync(args.map, 'utf8'));
    if (args.questions) {
      const cases = JSON.parse(readFileSync(args.questions, 'utf8')).cases;
      if (!Array.isArray(cases) || cases.length === 0) throw new Error('完整题单 cases 必须非空');
      const ids = cases.map((c) => c?.id);
      if (ids.some((id) => typeof id !== 'string' || !id.trim()) || new Set(ids).size !== ids.length)
        throw new Error('完整题单含缺失或重复题号');
      const actual = Object.keys(map);
      if (actual.length !== ids.length || ids.some((id) => !Object.hasOwn(map, id)))
        throw new Error('map 与完整题单不一致，禁止缺题放行');
    }
  } catch (err) {
    console.error(`题单/map 校验失败：${err.message}`);
    process.exit(2);
  }

  const child = spawnSync(
    process.execPath,
    [join(here, 'aggregate.mjs'), '--map', args.map, '--json', '--scores', ...args.scores],
    { encoding: 'utf8' },
  );
  if (child.status !== 0) {
    console.error('aggregate 运行失败：');
    console.error(child.stderr || child.stdout || `exit ${child.status}`);
    process.exit(2);
  }

  let result;
  try {
    result = JSON.parse(child.stdout);
  } catch {
    console.error('aggregate --json 输出无法解析：');
    console.error(child.stdout);
    process.exit(2);
  }

  const { A, B, TIE } = result.totals;
  const tie = TIE;
  const total = A + B + tie;
  const tieRatio = total ? tie / total : null;
  const agreementRate = result.agreement?.rate ?? null;
  const violations = [];

  if (total === 0) violations.push('没有可评估的题目');
  if (agreementRate === null) violations.push('缺少完整评委一致度');
  else if (agreementRate < args.minAgreement) {
    violations.push(`评委一致度过低：${(agreementRate * 100).toFixed(1)}% < 门槛 ${(args.minAgreement * 100).toFixed(0)}%`);
  }
  // Non-regression accepts ties. Any judge reporting a candidate loss flags that case,
  // including conflicts that legacy merge would hide as ties.
  const baseline = args.candidate === 'A' ? 'B' : 'A';
  const lossCases = args.candidate ? result.rows.filter((row) => Object.values(row.perJudge).includes(baseline)).map((row) => row.id) : [];
  const lossRate = total ? lossCases.length / total : null;
  if (args.candidate && lossRate !== null && lossRate > args.maxLossRate) {
    violations.push(`候选 ${args.candidate} 存在退步或争议：${lossCases.join(', ')}（${(lossRate * 100).toFixed(1)}% > ${(args.maxLossRate * 100).toFixed(1)}%）`);
  }
  if (!args.candidate && tieRatio !== null && tieRatio > args.maxTies) {
    violations.push(`平局比例过高：${(tieRatio * 100).toFixed(1)}% > 上限 ${(args.maxTies * 100).toFixed(0)}%`);
  }
  if (args.requireWinner) {
    const loser = args.requireWinner === 'A' ? 'B' : 'A';
    if (result.totals[args.requireWinner] <= result.totals[loser]) {
      violations.push(`要求 ${args.requireWinner} 胜出，但 ${args.requireWinner}=${result.totals[args.requireWinner]}、${loser}=${result.totals[loser]}`);
    }
  }

  const pass = violations.length === 0;
  const gate = {
    pass,
    violations,
    totals: result.totals,
    total,
    tieRatio,
    agreementRate,
    cohenKappa: result.cohenKappa ?? null,
    judges: result.judges,
    mode: args.candidate ? 'non-regression' : 'preference',
    candidate: args.candidate,
    lossCases,
    lossRate: args.candidate ? lossRate : null,
    maxLossRate: args.candidate ? args.maxLossRate : null,
    scope: '仅针对输入的固定回答及评审；不证明所有实际 DSH 输出无退步',
  };

  if (args.json) {
    process.stdout.write(`${JSON.stringify(gate, null, 2)}\n`);
  } else {
    console.log(`A/B 门槛：${pass ? 'PASS ✅' : 'FAIL ❌'}`);
    console.log(`  合计 A ${A} · B ${B} · 平 ${tie}（共 ${total}）`);
    if (agreementRate !== null) console.log(`  一致度 ${(agreementRate * 100).toFixed(1)}%（门槛 ${(args.minAgreement * 100).toFixed(0)}%）`);
    if (tieRatio !== null) console.log(`  平局比例 ${(tieRatio * 100).toFixed(1)}%${args.candidate ? '（无退步模式允许平局）' : `（上限 ${(args.maxTies * 100).toFixed(0)}%）`}`);
    if (args.candidate) console.log(`  候选 ${args.candidate} · 退步或争议 ${lossCases.length}/${total}`);
    if (args.requireWinner) console.log(`  要求胜方 ${args.requireWinner}`);
    console.log(`  ${gate.scope}`);
    for (const v of violations) console.log(`  ✗ ${v}`);
  }

  process.exit(pass ? 0 : 1);
}

main();
