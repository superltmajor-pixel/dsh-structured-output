#!/usr/bin/env node
// Build blind 甲/乙 pairwise inputs from two answer directories.
// Deterministic: same --seed gives same assignment; --swap reverses 甲/乙.
// This never calls a model; it only prepares human/judge input + mapping.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

function parseArgs(argv) {
  const args = { seed: '42', swap: false };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--swap') { args.swap = true; continue; }
    if (a.startsWith('--')) { args[a.slice(2)] = argv[i + 1]; i += 1; }
  }
  return args;
}

function hashSeed(text) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < text.length; i += 1) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function cleanAnswer(text, id) {
  // Strip only a recognized capture header; preserve the answer's own headings.
  const lines = String(text).replace(/\r\n/g, '\n').split('\n');
  if (lines[0]?.trim() !== `# ${id}`) return lines.join('\n').trim();
  let i = 1;
  while (lines[i]?.trim() === '') i += 1;
  if (/^问题[：:]/.test(lines[i] ?? '')) {
    i += 1;
    while (lines[i]?.trim() === '') i += 1;
    if (/^材料[：:]/.test(lines[i] ?? '')) {
      i += 1;
      while (lines[i]?.trim() === '') i += 1;
    }
  }
  return lines.slice(i).join('\n').trim();
}

const args = parseArgs(process.argv.slice(2));
for (const required of ['a', 'b', 'questions', 'out']) {
  if (!args[required]) {
    console.error(`usage: node scripts/ab.mjs --a <dir> --b <dir> --questions <questions.json> --out <dir> [--seed 42] [--swap]`);
    console.error(`missing --${required}`);
    process.exit(2);
  }
}

const aDir = resolve(args.a);
const bDir = resolve(args.b);
const questions = JSON.parse(readFileSync(resolve(args.questions), 'utf8')).cases;
const outDir = resolve(args.out);
if (!Array.isArray(questions) || questions.length === 0) throw new Error('cases 必须是非空数组');
const seen = new Set();
// Validate all inputs before producing artifacts; never emit a reduced map.
const pairs = questions.map((testCase) => {
  if (!testCase || !/^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(testCase.id ?? '') || seen.has(testCase.id))
    throw new Error('题号缺失、非法或重复');
  seen.add(testCase.id);
  const question = testCase.question ?? testCase.prompt;
  if (typeof question !== 'string' || !question.trim()) throw new Error(`${testCase.id}: 缺少问题正文`);
  const answers = [aDir, bDir].map((dir) => {
    const file = join(dir, `${testCase.id}.md`);
    if (!existsSync(file)) throw new Error(`${testCase.id}: 缺少答案 ${file}`);
    const text = cleanAnswer(readFileSync(file, 'utf8'), testCase.id);
    if (!text.trim()) throw new Error(`${testCase.id}: 答案为空`);
    return text;
  });
  return { testCase, question, answers };
});

const seed = hashSeed(String(args.seed));
const rand = mulberry32(seed);

const lines = ['# A/B 盲评（甲/乙 顺序已随机）', '', '甲/乙与版本无关。先检查事实、必要信息、任务完成、用户格式和工具能力是否准确，再比较表达效率；不要仅因更长、更短或使用表格就判优。情绪题按用户需求判断，不能默认给建议优于倾听。写明逐题理由；无法区分时判平。完整准则见 examples/rubric.md。', ''];
const map = {};
const meta = { seed: args.seed, swap: Boolean(args.swap), generatedAt: new Date().toISOString(), cases: [] };
pairs.forEach(({ testCase, question, answers: [textA, textB] }, index) => {

  const order = rand() < 0.5 ? ['A', 'B'] : ['B', 'A'];
  const first = args.swap ? order[1] : order[0];
  const second = args.swap ? order[0] : order[1];
  const body = { 甲: first, 乙: second };
  map[testCase.id] = body;

  meta.cases.push({ id: testCase.id, 甲: first, 乙: second });

  lines.push(`## ${index + 1}. ${testCase.id}`, '');
  lines.push(`用户：${question}`);
  if (testCase.material) lines.push('', `材料：${testCase.material}`);
  lines.push('');
  lines.push(`甲：${body.甲 === 'A' ? textA : textB}`);
  lines.push('');
  lines.push(`乙：${body.乙 === 'A' ? textA : textB}`);
  lines.push('');
});

mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, 'pairwise-input.md'), `${lines.join('\n')}\n`);
writeFileSync(join(outDir, 'pairwise-map.json'), `${JSON.stringify(map, null, 2)}\n`);
writeFileSync(join(outDir, 'pairwise-meta.json'), `${JSON.stringify(meta, null, 2)}\n`);

console.log(`wrote ${Object.keys(map).length} pairs to ${outDir}`);
console.log(`  pairwise-input.md · pairwise-map.json · pairwise-meta.json`);
console.log(`  seed=${args.seed}${args.swap ? ' · swap' : ''}`);
