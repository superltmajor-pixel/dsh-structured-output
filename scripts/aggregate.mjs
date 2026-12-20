#!/usr/bin/env node
// Merge blind judge results into per-case winners and totals.
// Rules are explicit and deterministic: one tie + one win => win; opposite wins => tie.
import { readFileSync, realpathSync } from 'node:fs';
import { resolve } from 'node:path';

function parseArgs(argv) {
  const args = { json: false, scores: [] };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--json') { args.json = true; continue; }
    if (a === '--scores') continue;
    if (a === '--map') { args.map = argv[i + 1]; i += 1; continue; }
    if (!a.startsWith('--')) args.scores.push(a);
    else throw new Error(`未知参数：${a}`);
  }
  return args;
}

const args = parseArgs(process.argv.slice(2));
if (!args.map || args.scores.length === 0) {
  console.error('usage: node scripts/aggregate.mjs --map <pairwise-map.json> --scores <judge1.json> [judge2.json ...] [--json]');
  process.exit(2);
}

const map = JSON.parse(readFileSync(resolve(args.map), 'utf8'));
if (!map || typeof map !== 'object' || Array.isArray(map) || Object.keys(map).length === 0) {
  throw new Error('map 必须是非空对象');
}
for (const [id, entry] of Object.entries(map)) {
  if (!entry || !['A', 'B'].includes(entry.甲) || !['A', 'B'].includes(entry.乙) || entry.甲 === entry.乙) {
    throw new Error(`${id}: map 必须把甲/乙分别映射为 A/B`);
  }
}
const judgePaths = args.scores.map((file) => realpathSync(resolve(file)));
if (new Set(judgePaths).size !== judgePaths.length) throw new Error('评委文件重复，不能冒充独立评审');
const TIE = 'TIE';

function normalizeWinner(value) {
  const v = String(value ?? '').trim().toLowerCase();
  if (['甲', '左', 'left', '1'].includes(v)) return '甲';
  if (['乙', '右', 'right', '2'].includes(v)) return '乙';
  if (['平', 'tie', 'equal', 'draw', '0', 'both'].includes(v)) return TIE;
  return null;
}

function toVersion(caseId, side) {
  if (side === TIE) return TIE;
  const entry = map[caseId];
  if (!entry) return null;
  const version = entry[side];
  return version === 'A' || version === 'B' ? version : null;
}

function readJudge(file) {
  const data = JSON.parse(readFileSync(resolve(file), 'utf8'));
  const rows = [];
  const seen = new Set();
  const push = (id, winner) => {
    if (typeof id !== 'string' || !Object.hasOwn(map, id)) throw new Error(`${file}: 未知或缺失题号 ${id}`);
    if (seen.has(id)) throw new Error(`${file}: 重复题号 ${id}`);
    const normalized = normalizeWinner(winner);
    if (!normalized) throw new Error(`${file}: ${id} 的评分无效`);
    seen.add(id);
    rows.push({ id, winner: normalized });
  };
  if (Array.isArray(data)) {
    for (const row of data) push(row.id ?? row.case ?? row.caseId, row.winner ?? row.pick ?? row.result);
  } else if (Array.isArray(data.results)) {
    for (const row of data.results) push(row.id ?? row.case ?? row.caseId, row.winner ?? row.pick ?? row.result);
  } else if (Array.isArray(data.cases)) {
    for (const row of data.cases) push(row.id ?? row.case, row.winner ?? row.pick ?? row.result);
  } else {
    for (const [id, winner] of Object.entries(data)) push(id, winner);
  }
  const missing = Object.keys(map).filter((id) => !seen.has(id));
  if (missing.length) throw new Error(`${file}: 缺少评分 ${missing.join(', ')}`);
  return { file, rows };
}

const judges = args.scores.map(readJudge);
const ids = Object.keys(map).sort();

function mergeDecisions(decisions) {
  const wins = new Set(decisions.filter((d) => d !== TIE));
  if (wins.size === 1) return [...wins][0];
  return TIE;
}

function cohenKappa(pairs) {
  // pairs: array of [d1, d2] with labels A|B|TIE
  const labels = ['A', 'B', TIE];
  const n = pairs.length;
  if (n === 0) return null;
  const observed = pairs.filter(([x, y]) => x === y).length / n;
  let expected = 0;
  for (const label of labels) {
    const p1 = pairs.filter(([x]) => x === label).length / n;
    const p2 = pairs.filter(([, y]) => y === label).length / n;
    expected += p1 * p2;
  }
  if (expected === 1) return 1;
  return (observed - expected) / (1 - expected);
}

const rows = [];
const totals = { A: 0, B: 0, TIE: 0 };
const byCategory = {};

for (const id of ids) {
  const decisions = [];
  const perJudge = {};
  for (const judge of judges) {
    const row = judge.rows.find((entry) => entry.id === id);
    const version = row ? toVersion(id, row.winner) : null;
    perJudge[judge.file] = version ?? '-';
    if (version) decisions.push(version);
  }
  if (decisions.length === 0) continue;
  const merged = mergeDecisions(decisions);
  totals[merged === TIE ? 'TIE' : merged] += 1;
  const category = id.split('-')[0];
  byCategory[category] = byCategory[category] || { A: 0, B: 0, TIE: 0 };
  byCategory[category][merged === TIE ? 'TIE' : merged] += 1;
  rows.push({ id, perJudge, merged });
}

// Agreement
let agreement = { unanimous: null, total: 0, rate: null };
let agreementText = 'n/a';
let kappaText = 'n/a';
let kappaNumber = null;
if (judges.length >= 2) {
  const valid = rows.filter((row) => Object.values(row.perJudge).every((v) => v !== '-'));
  const unanimous = valid.filter((row) => new Set(Object.values(row.perJudge)).size === 1).length;
  agreement = { unanimous, total: valid.length, rate: valid.length ? unanimous / valid.length : null };
  agreementText = valid.length ? `${unanimous}/${valid.length} 逐题一致（${((unanimous / valid.length) * 100).toFixed(1)}%）` : 'n/a';
  if (judges.length === 2) {
    const pairs = valid.map((row) => Object.values(row.perJudge));
    const kappa = cohenKappa(pairs);
    kappaNumber = kappa;
    kappaText = kappa === null ? 'n/a' : kappa.toFixed(3);
  }
}

const result = { totals, byCategory, agreement, agreementText, cohenKappa: kappaNumber, judges: judges.map((judge) => judge.file), rows };

if (args.json) {
  console.log(JSON.stringify(result, null, 2));
} else {
  console.log('| 用例 | 各评委 | 合并 |');
  console.log('|---|---|---|');
  for (const row of rows) {
    const judgeCells = Object.values(row.perJudge).join(' / ');
    console.log(`| ${row.id} | ${judgeCells} | ${row.merged === TIE ? '平' : row.merged} |`);
  }
  console.log('');
  console.log(`合计：A ${totals.A} · B ${totals.B} · 平 ${totals.TIE}`);
  for (const [category, counts] of Object.entries(byCategory)) {
    console.log(`  ${category}: A ${counts.A} / B ${counts.B} / 平 ${counts.TIE}`);
  }
  console.log(`一致度：${agreementText}${judges.length === 2 ? ` · Cohen κ ${kappaText}` : ''}`);
}

process.exit(Object.keys(map).length === 0 ? 1 : 0);
