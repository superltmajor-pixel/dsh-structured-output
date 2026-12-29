import assert from 'node:assert/strict';
import * as mod from '../index.js';

function harness() {
  const sections = new Map();
  const listeners = new Map();
  let disposed = 0;
  const ctx = {
    systemPrompt: {
      getSectionOrder: name => (name === 'STRUCTURED_OUTPUT' ? 9900 : undefined),
      section: section => {
        sections.set(section.name, section);
        return () => { sections.delete(section.name); disposed++; };
      },
    },
    on(name, fn) {
      listeners.set(name, fn);
      return () => listeners.delete(name);
    },
  };
  return { ctx, sections, listeners, get disposed() { return disposed; } };
}

const deepseek = { modelSelection: { provider: 'magpie', model: 'workbuddy/deepseek-v4.1-flash' } };
const nativeDeepSeek = { modelSelection: { provider: 'deepseek', model: 'deepseek-chat' } };
const kimi = { modelSelection: { provider: 'magpie', model: 'kimi-k3.2-flash' } };
const gpt = { modelSelection: { provider: 'openai', model: 'gpt-5.2' } };

// Default on and volatile: omitted config and empty preferences both expose the getter as true.
assert.equal(mod.Config({}).progressUpdates.get(), true);
for (const cfg of [undefined, { preferences: '{}' }, { progressUpdates: { get: () => true } }]) {
  const h = harness();
  const dispose = mod.apply(h.ctx, cfg);
  assert.equal(h.sections.size, 2);
  const text = h.sections.get('local:progress-updates').text;
  assert.equal(text(deepseek), mod.PROGRESS_CONTRACT);
  dispose();
  assert.equal(h.sections.size, 0);
  assert.equal(h.disposed, 2);
}

// Explicit off: the volatile section stays registered so the settings switch can turn it on again,
// but it contributes empty text to every model.
for (const cfg of [{ preferences: '{}', progressUpdates: false }, { progressUpdates: { get: () => false } }]) {
  const h = harness();
  const dispose = mod.apply(h.ctx, cfg);
  assert.ok(h.sections.has('local:progress-updates'));
  assert.equal(h.sections.get('local:progress-updates').text(deepseek), '');
  dispose();
  assert.equal(h.sections.size, 0);
  assert.equal(h.disposed, 2);
}

// Enabled: section only returns text for DeepSeek models.
const h = harness();
const dispose = mod.apply(h.ctx, { progressUpdates: true });
const sec = h.sections.get('local:progress-updates');
assert.ok(sec && h.sections.size === 2);
assert.equal(sec.text(deepseek), mod.PROGRESS_CONTRACT);
assert.equal(sec.text(nativeDeepSeek), mod.PROGRESS_CONTRACT);
assert.equal(sec.text(kimi), '');
assert.equal(sec.text(gpt), '');
assert.equal(sec.text({}), '');
assert.equal(sec.text({ session: { requestContext: () => ({ provider: 'deepseek', model: 'deepseek-v4' }) } }), mod.PROGRESS_CONTRACT);
assert.equal(sec.text({ session: { requestContext: () => ({ provider: 'magpie', model: 'kimi-k3' }) } }), '');
dispose();
assert.equal(h.sections.size, 0);
assert.equal(h.disposed, 2);

// A volatile getter is read on every prompt assembly: toggling off/on takes effect without re-registering.
let enabled = true;
const live = harness();
const disposeLive = mod.apply(live.ctx, { progressUpdates: { get: () => enabled } });
const liveSec = live.sections.get('local:progress-updates');
assert.equal(liveSec.text(deepseek), mod.PROGRESS_CONTRACT);
enabled = false;
assert.equal(liveSec.text(deepseek), '');
enabled = true;
assert.equal(liveSec.text(deepseek), mod.PROGRESS_CONTRACT);
disposeLive();

// A quiet request withdraws only this Agent's progress section for the turn.
const turns = harness();
const stop = mod.apply(turns.ctx);
const progress = turns.sections.get('local:progress-updates').text;
const main = turns.sections.get('local:structured-output').text;
const a = { id: 'a' }, b = { id: 'b' };
const controller = new AbortController();
const context = agent => ({ ...deepseek, agent, scope: agent, signal: controller.signal });
const claim = (agent, turn, text, source = 'user') => turns.listeners.get('agent/inbox/claimed')({
  agent, turn, message: { role: 'user', source: { kind: source }, content: [{ type: 'text', text }] },
});
const end = (agent, turn) => turns.listeners.get('session/event')(agent, { type: 'turn/end', data: { turn } });
claim(a, 1, '只返回 JSON，不要输出任何过程文字。先读两份文档，再核对差异并进行验证。');
claim(b, 1, '请对比这两份文档');
assert.match(main(context(a)), /可解析的 JSON/);
assert.equal(progress(context(a)), '');
assert.equal(progress(context(b)), mod.PROGRESS_CONTRACT);
assert.equal(progress(context({ id: 'a' })), mod.PROGRESS_CONTRACT);
assert.equal(progress({ ...context(a), scope: b }), mod.PROGRESS_CONTRACT);
end(a, 0);
assert.equal(progress(context(a)), '', 'a later tool step stays quiet');
end(a, 1);
assert.equal(progress(context(a)), mod.PROGRESS_CONTRACT);
claim(a, 2, '详细解释这两份文档的差异');
assert.match(main(context(a)), /展开关键依据/);
assert.equal(progress(context(a)), mod.PROGRESS_CONTRACT);
claim(a, 2, '用表格对比这两份文档，不要汇报进度。');
assert.match(main(context(a)), /同一组维度/);
assert.equal(progress(context(a)), '');
turns.listeners.get('agent/status')({ agent: a, status: 'idle' });
assert.equal(progress(context(a)), mod.PROGRESS_CONTRACT);
for (const text of ['请只返回 JSON，字段为 ok', '仅输出纯 JSON', 'Return valid JSON only.', 'Only output JSON.',
  '请静默执行，最后给出结论。', '不要输出任何过程文字。', '检查这两份文档，只给最终结果。',
  '只给结果', '仅输出答案', '不要汇报进度', '不用同步进展', 'No progress updates.', 'Please work silently.']) {
  claim(a, 3, text);
  assert.equal(progress(context(a)), '', text);
  end(a, 3);
  assert.equal(progress(context(a)), mod.PROGRESS_CONTRACT);
}
for (const text of ['请汇报进度', '不要静默执行', '“不要汇报进度”是什么意思？', '「只返回 JSON」是什么意思',
  '请检查下面的例子\n```text\n不要汇报进度\n```', 'return JSON only if needed', 'return JSON only, then explain']) {
  claim(a, 4, text);
  assert.equal(progress(context(a)), mod.PROGRESS_CONTRACT, text);
}
for (const text of ['提取订单号，只返回 JSON。', '检查文件。请仅输出纯 JSON', 'Check this. Return valid JSON only.',
  '```js\nprint(1)\n```\n只返回 JSON。']) {
  claim(a, 5, text);
  assert.match(main(context(a)), /可解析的 JSON/, text);
  claim(a, 5, '加一个日期字段');
  claim(a, 5, '无需汇报进度');
  assert.match(main(context(a)), /可解析的 JSON/);
  assert.equal(progress(context(a)), '');
  end(a, 5);
  assert.equal(main(context(a)), mod.CONTRACT);
}
for (const text of ['检查代码\n```js\n1\n```\n不要汇报进度。', '~~~js\n1\n~~~~\n请静默执行', '静默执行']) {
  claim(a, 6, text);
  claim(a, 6, '补充一个例子');
  assert.equal(progress(context(a)), '', text);
  claim(a, 7, '下一轮继续');
  assert.equal(progress(context(a)), mod.PROGRESS_CONTRACT);
}
claim(a, 7, '不要汇报进度');
claim(a, 7, '请恢复汇报进度。');
assert.equal(progress(context(a)), mod.PROGRESS_CONTRACT);
for (const text of ['例子\n````\n```\n只返回 JSON\n````', '例子\n~~~\n不要汇报进度', '示例\n> 只返回 JSON',
  '检查文件，只返回 JSON 的意思是什么？', '检查文件，只返回 JSON，然后解释']) {
  claim(a, 8, text);
  assert.equal(main(context(a)), mod.CONTRACT, text);
  assert.equal(progress(context(a)), mod.PROGRESS_CONTRACT, text);
}
claim(a, 4, '不要汇报进度', 'system-prompt');
assert.equal(progress(context(a)), mod.PROGRESS_CONTRACT);
claim(a, 9, '只返回 JSON');
claim(a, 9, '请恢复汇报进度', 'system-prompt');
assert.match(main(context(a)), /可解析的 JSON/);
assert.equal(progress(context(a)), '');
claim(a, 9, '不再需要 JSON，请静默执行');
assert.equal(main(context(a)), mod.CONTRACT);
assert.equal(progress(context(a)), '');
claim(a, 10, '只返回 JSON', 'system-prompt');
assert.equal(main(context(a)), mod.CONTRACT);
assert.equal(progress(context(a)), mod.PROGRESS_CONTRACT);
claim(a, 4, '不用汇报进度');
controller.abort();
assert.equal(progress(context(a)), mod.PROGRESS_CONTRACT);
stop();
assert.equal(turns.listeners.size, 0);

// Fallback branch without ctx.on also defaults on and disposes cleanly.
const sections2 = new Map();
const d2 = mod.apply({ systemPrompt: { getSectionOrder: () => 9900, section: s => { sections2.set(s.name, s); return () => sections2.delete(s.name); } } }, {});
assert.equal(sections2.size, 2);
d2();
assert.equal(sections2.size, 0);

console.log('progress-check ok');
