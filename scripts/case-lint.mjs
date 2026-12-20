#!/usr/bin/env node
// Validate cases/cases.json: duplicate ids, malformed schema, unknown/illegal checks.
// Offline and deterministic: no network, no model calls. Exit 1 on any hard error.
//
// usage: node scripts/case-lint.mjs [--file cases/cases.json]
//
// Why: analyze() silently ignores check keys it does not know, so a typo like
// "requireTable2" would look "enforced" while actually doing nothing. This lint
// fails such assertions loudly, and catches duplicate ids that make eval/score
// address the wrong case.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// Keep these in sync with scripts/lib.mjs analyze().
const NUMERIC_CHECKS = new Set(['maxSentences', 'maxBullets', 'maxHeadings', 'maxChars', 'maxCodeBlockLines']);
const BOOLEAN_CHECKS = new Set([
  'requireConclusion', 'requireTable', 'requireRisk', 'requireNextStep',
  'requireFileRef', 'allowTable', 'forbidRepeatSummary',
]);
// Categories with filler-signal sets in scripts/lib.mjs SIGNALS. Unknown values are a
// warning, not an error: analyze() simply skips filler checks for them.
const KNOWN_CATEGORIES = new Set(['simple', 'complex', 'code', 'emotional']);
const ID_PATTERN = /^[a-z][a-z0-9]*-\d{2,}$/;

function parseArgs(argv) {
  const args = { file: null };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--file') { args.file = argv[i + 1]; i += 1; continue; }
    if (!a.startsWith('--') && !args.file) { args.file = a; continue; }
    if (a.startsWith('--')) throw new Error(`未知参数：${a}`);
  }
  return args;
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function lint(data) {
  const errors = [];
  const warnings = [];
  const err = (msg) => errors.push(msg);
  const warn = (msg) => warnings.push(msg);

  if (!isPlainObject(data)) {
    err('顶层必须是 JSON 对象');
    return { errors, warnings, count: 0 };
  }
  if (typeof data.schemaVersion !== 'number') warn('缺少数值型 schemaVersion');
  if (!Array.isArray(data.cases)) {
    err('缺少 cases 数组');
    return { errors, warnings, count: 0 };
  }
  if (data.cases.length === 0) err('cases 为空，评测无从谈起');

  const seen = new Map();
  const seenFold = new Map(); // ids map to <id>.md files; Windows is case-insensitive

  data.cases.forEach((testCase, index) => {
    const at = `cases[${index}]`;
    if (!isPlainObject(testCase)) {
      err(`${at}: 必须是对象`);
      return;
    }

    // id
    const id = testCase.id;
    if (typeof id !== 'string' || id.trim() === '') {
      err(`${at}: 缺少非空字符串 id`);
    } else {
      if (seen.has(id)) err(`${at}: 重复 id "${id}"（与 cases[${seen.get(id)}] 冲突）`);
      else seen.set(id, index);
      const fold = id.toLowerCase();
      if (seenFold.has(fold) && seenFold.get(fold) !== index) {
        err(`${at}: id "${id}" 与 cases[${seenFold.get(fold)}] 仅大小写不同；它们会写成同一个文件，在大小写不敏感的文件系统上互相覆盖`);
      } else if (!seenFold.has(fold)) {
        seenFold.set(fold, index);
      }
      if (!ID_PATTERN.test(id)) {
        err(`${at}: id "${id}" 不符合 <category>-<NN> 形式（eval/score 用它拼文件名，格式不合法即视为硬错误）`);
      }
    }
    const label = typeof id === 'string' && id ? id : at;

    // prompt (cases.json uses `prompt`; questions.json uses `question` — do not mix)
    if (typeof testCase.prompt !== 'string' || testCase.prompt.trim() === '') {
      if (typeof testCase.question === 'string') {
        err(`${label}: 用例字段是 question，应为 prompt（cases.json 与 questions.json 结构不同）`);
      } else {
        err(`${label}: 缺少非空字符串 prompt`);
      }
    }

    // category
    if (typeof testCase.category !== 'string' || testCase.category.trim() === '') {
      warn(`${label}: 缺少 category（不影响结构评分，但会跳过套话线索）`);
    } else if (!KNOWN_CATEGORIES.has(testCase.category)) {
      warn(`${label}: 未知 category "${testCase.category}"（lib.mjs 里没有对应 SIGNALS，套话检查会被跳过）`);
    }

    // checks
    if (testCase.checks === undefined) {
      warn(`${label}: 没有 checks，该用例不会触发任何结构断言`);
      return;
    }
    if (!isPlainObject(testCase.checks)) {
      err(`${label}: checks 必须是对象`);
      return;
    }
    if (Object.keys(testCase.checks).length === 0) {
      warn(`${label}: checks 为空对象`);
    }
    for (const [key, value] of Object.entries(testCase.checks)) {
      if (NUMERIC_CHECKS.has(key)) {
        if (!Number.isInteger(value) || value < 0) {
          err(`${label}: checks.${key} 必须是非负整数，实际为 ${JSON.stringify(value)}`);
        }
      } else if (BOOLEAN_CHECKS.has(key)) {
        if (typeof value !== 'boolean') {
          err(`${label}: checks.${key} 必须是布尔值，实际为 ${JSON.stringify(value)}`);
        }
      } else {
        err(`${label}: 未知断言 "${key}"（analyze() 会静默忽略，等于没约束）`);
      }
    }
  });

  return { errors, warnings, count: data.cases.length };
}

const args = parseArgs(process.argv.slice(2));
const defaultFile = fileURLToPath(new URL('../cases/cases.json', import.meta.url));
const file = resolve(args.file || defaultFile);

let data;
try {
  data = JSON.parse(readFileSync(file, 'utf8'));
} catch (error) {
  console.error(`case-lint: 无法读取或解析 ${file}`);
  console.error(String(error.message || error));
  process.exit(2);
}

const { errors, warnings, count } = lint(data);

for (const w of warnings) console.log(`  警告 ${w}`);
for (const e of errors) console.log(`  错误 ${e}`);

if (errors.length > 0) {
  console.log(`case-lint FAILED · ${count} 条用例 · ${errors.length} 错误 · ${warnings.length} 警告`);
  process.exit(1);
}
console.log(`case-lint ok · ${count} 条用例 · 0 错误 · ${warnings.length} 警告`);
process.exit(0);
