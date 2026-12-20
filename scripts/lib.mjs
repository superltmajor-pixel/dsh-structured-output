// Offline structural diagnostics only. Semantic quality, risk adequacy and
// task completion require content review; keyword presence cannot prove them.

/** Rough estimate only; not a provider tokenizer. */
export function estimateTokens(text) {
  const cjk = (text.match(/[㐀-鿿豈-﫿]/g) || []).length;
  const latin = (text.match(/[A-Za-z0-9_]+/g) || []).length;
  const other = text
    .replace(/[㐀-鿿豈-﫿]/g, ' ')
    .replace(/[A-Za-z0-9_]+/g, ' ')
    .trim().length;
  return Math.ceil(cjk * 1.0 + latin * 0.75 + other * 0.35);
}

// Wording is a review cue, never an automatic quality penalty. In particular,
// necessary caveats and numbered steps must not be rejected for their wording.
const SIGNALS = [
  [/^[\s>#*\-]*(?:这是个?好问题|很好的问题)/, '检查开头是否有无关奉承'],
  [/(?:^|[。！？!?\n])\s*(?:首先|其次|再者|最后)[，,]/, '检查序号是否有助于理解'],
  [/(?:^|[。！？!?\n])\s*(?:总的来说|综上所述|总之)[，,]?/, '检查总结是否重复'],
  [/(?:希望(?:这|以上)?(?:对你)?有(?:所)?帮助|希望这能帮到你)[！!。.]?\s*$/, '检查结尾是否冗余'],
  [/(?:需要注意的是|值得一提的是)/, '检查提示是否必要；必要风险说明应保留'],
];

function markdownParts(text) {
  const prose = [];
  let fence = null;
  let codeLines = 0;
  let maxCodeLines = 0;
  for (const line of text.split(/\r?\n/)) {
    if (fence) {
      const end = line.match(/^ {0,3}(`{3,}|~{3,})\s*$/);
      if (end && end[1][0] === fence[0] && end[1].length >= fence.length) {
        maxCodeLines = Math.max(maxCodeLines, codeLines);
        fence = null;
      } else codeLines += 1;
      continue;
    }
    const start = line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
    if (start && !(start[1][0] === '`' && start[2].includes('`'))) {
      fence = start[1];
      codeLines = 0;
    } else prose.push(line);
  }
  if (fence) maxCodeLines = Math.max(maxCodeLines, codeLines);
  return { prose: prose.join('\n'), maxCodeLines, unclosedFence: fence !== null };
}

// A file reference is a path-like token ending in a known source or document suffix.
// Broad enough for common languages and configs, and matched against prose only, so an
// `import './util.js'` inside a fenced code block cannot satisfy requireFileRef.
const FILE_REF = /[A-Za-z0-9_./\\:-]+\.(?:py|pyi|js|mjs|cjs|jsx|ts|tsx|vue|svelte|astro|go|java|kt|kts|scala|rb|rs|php|c|h|cc|cpp|cxx|hpp|hh|cs|swift|m|mm|sql|yml|yaml|json|jsonc|toml|ini|cfg|conf|xml|html|htm|css|scss|less|sh|bash|zsh|fish|ps1|bat|cmd|r|jl|lua|dart|gradle|properties|md|txt|csv|tsv|log|ipynb)\b/;

function tableCells(line) {
  return line.trim().replace(/^\|/, '').replace(/\|$/, '').split(/(?<!\\)\|/).map((c) => c.trim());
}

function isTableDelimiter(lines, i) {
  const line = lines[i];
  if (i === 0 || !line.includes('|') || !lines[i - 1].includes('|')) return false;
  const delimiters = tableCells(line);
  const headers = tableCells(lines[i - 1]);
  return delimiters.length >= 2 && headers.length === delimiters.length &&
    headers.some(Boolean) && delimiters.every((c) => /^:?-{3,}:?$/.test(c));
}

function hasMarkdownTable(lines) {
  return lines.some((_, i) => isTableDelimiter(lines, i));
}

/** Count actual tables (header + delimiter pairs), not every row that happens to contain a pipe. */
function countTables(lines) {
  let count = 0;
  for (let i = 1; i < lines.length; i += 1) if (isTableDelimiter(lines, i)) count += 1;
  return count;
}

/** Collect heuristic stats. Semantic-looking flags are keyword cues only. */
export function stats(text, prepared) {
  const { prose, maxCodeLines, unclosedFence } = prepared || markdownParts(text);
  const lines = prose.split(/\r?\n/);
  // Sentence count is about prose. A heading or table row is already bounded by its own
  // check (maxHeadings / requireTable), so counting it as a sentence double-penalizes and
  // makes a required table collide with maxSentences on long tables.
  const sentenceSource = lines
    .filter((line) => !/^\s*#{1,6}\s+/.test(line))
    .filter((line) => (line.match(/\|/g) || []).length < 2)
    .join('\n');
  const sentences = [...new Intl.Segmenter('en', { granularity: 'sentence' }).segment(sentenceSource)]
    .map(({ segment }) => segment.trim()).filter(Boolean);
  const first = sentences[0] || '';
  const last = sentences[sentences.length - 1] || '';
  const norm = (s) => s.replace(/[\s，。！？；：、,.!?;:'"“”‘’()（）]/g, '');
  const a = norm(first), b = norm(last);
  let repeat = 0;
  if (b.length >= 4) {
    const chars = new Set(b);
    repeat = [...chars].filter((ch) => a.includes(ch)).length / chars.size;
  }
  return {
    chars: prose.replace(/\s+/g, '').length,
    sentences: sentences.length,
    bullets: lines.filter((l) => /^\s*(?:[-*•]|\d+[.)、])\s+/.test(l)).length,
    headings: lines.filter((l) => /^\s*#{1,6}\s+/.test(l)).length,
    tables: countTables(lines),
    hasTable: hasMarkdownTable(lines),
    maxCodeLines,
    unclosedFence,
    hasFileRef: FILE_REF.test(prose),
    conclusionFirst: /^[\s#>*]*(结论|答案|先说结论|直接说|建议|推荐)/.test(prose) ||
      /^(?:recommendation|answer|conclusion)\s*:/i.test(prose.trim()),
    hasRisk: /风险|代价|坑|限制|注意/.test(prose),
    hasNextStep: /下一步|接下来|建议|可以|如果要|需要你|发我|提供|贴下|给我|给出|先(?:用|看|查|跑|执行|确认)/.test(prose),
    repeatsSummary: sentences.length > 1 && b.length >= 4 &&
      (repeat >= 0.6 || /^(?:总之|总的来说|综上|总结)/.test(last)),
  };
}

/** Explicit case constraints all have to pass; score is diagnostic only. */
export function analyze(text, testCase) {
  if (typeof text !== 'string' || text.trim().length === 0) {
    return { score: 0, pass: false, violations: ['回答为空或不是文本'], warnings: [], stats: stats('') };
  }
  const checks = testCase.checks || {};
  const parts = markdownParts(text);
  const s = stats(text, parts);
  const violations = [];
  const warnings = [];
  let score = 100;
  const hit = (reason, penalty) => { violations.push(reason); score -= penalty; };
  if (s.unclosedFence) hit('代码围栏未闭合，需核对是否截断', 25);
  if (checks.maxSentences !== undefined && s.sentences > checks.maxSentences)
    hit(`句子数 ${s.sentences} > ${checks.maxSentences}`, 20 + (s.sentences - checks.maxSentences) * 5);
  if (checks.maxBullets !== undefined && s.bullets > checks.maxBullets) hit(`列表项 ${s.bullets} > ${checks.maxBullets}`, 20);
  if (checks.maxHeadings !== undefined && s.headings > checks.maxHeadings) hit(`标题 ${s.headings} > ${checks.maxHeadings}`, 20);
  if (checks.maxChars !== undefined && s.chars > checks.maxChars) hit(`字数 ${s.chars} > ${checks.maxChars}`, 15);
  if (checks.maxCodeBlockLines !== undefined && s.maxCodeLines > checks.maxCodeBlockLines) hit(`代码块 ${s.maxCodeLines} 行 > ${checks.maxCodeBlockLines}`, 25);
  if (checks.requireConclusion && !s.conclusionFirst) warnings.push('未识别结论标记；人工检查开头是否已直接给出建议，不能要求固定措辞');
  if (checks.requireTable && !s.hasTable) hit('缺少对比表格', 20);
  if (checks.requireRisk && !s.hasRisk) hit('缺少风险/限制标记（结构检查）', 20);
  if (checks.requireNextStep && !s.hasNextStep) hit('缺少下一步/建议标记（结构检查）', 15);
  if (checks.requireFileRef && !s.hasFileRef) hit('缺少文件或路径引用', 20);
  if (checks.allowTable === false && s.hasTable) hit('用例不允许表格', 20);
  if (checks.forbidRepeatSummary && s.repeatsSummary) warnings.push('疑似重复总结；需人工核对，字符重合不代表语义重复');
  for (const [pattern, reason] of SIGNALS) if (pattern.test(parts.prose)) warnings.push(reason);
  if (checks.requireRisk || checks.requireNextStep) warnings.push('风险与下一步只检查标记；否定句、泛泛建议和内容是否充分必须复核');
  score = Math.max(0, Math.min(100, score));
  return { score, pass: violations.length === 0, violations, warnings, stats: s };
}

export function formatReport(id, result) {
  const lines = [`[${result.pass ? 'PASS' : 'FAIL'}] ${id}  score=${result.score}`];
  if (result.violations.length === 0) lines.push('  · 无结构断言失败（不代表内容质量通过）');
  else for (const v of result.violations) lines.push(`  · ${v}`);
  for (const warning of result.warnings || []) lines.push(`  ? ${warning}`);
  return lines.join('\n');
}
