import assert from 'node:assert/strict';
import * as mod from '../index.js';

function harness() {
  const sections = new Map();
  let disposed = 0;
  const ctx = {
    systemPrompt: {
      getSectionOrder: name => (name === 'STRUCTURED_OUTPUT' ? 9900 : undefined),
      section: section => {
        sections.set(section.name, section);
        return () => { sections.delete(section.name); disposed++; };
      },
    },
    on: () => () => {},
  };
  return { ctx, sections, get disposed() { return disposed; } };
}

const deepseek = { modelSelection: { provider: 'magpie', model: 'workbuddy/deepseek-v4.1-flash' } };
const nativeDeepSeek = { modelSelection: { provider: 'deepseek', model: 'deepseek-chat' } };
const kimi = { modelSelection: { provider: 'magpie', model: 'kimi-k3.2-flash' } };
const gpt = { modelSelection: { provider: 'openai', model: 'gpt-5.2' } };

// Default on: omitted config and empty preferences still register the section.
assert.equal(mod.Config({}).progressUpdates, true);
for (const cfg of [undefined, { preferences: '{}' }, { progressUpdates: true }, { progressUpdates: { get: () => true } }]) {
  const h = harness();
  const dispose = mod.apply(h.ctx, cfg);
  assert.equal(h.sections.size, 2);
  assert.ok(h.sections.has('local:progress-updates'));
  dispose();
  assert.equal(h.sections.size, 0);
  assert.equal(h.disposed, 2);
}

// Explicit off: extra section is NOT registered at all.
for (const cfg of [{ preferences: '{}', progressUpdates: false }, { progressUpdates: { get: () => false } }]) {
  const h = harness();
  const dispose = mod.apply(h.ctx, cfg);
  assert.equal(h.sections.has('local:progress-updates'), false);
  assert.equal(h.sections.size, 1);
  dispose();
  assert.equal(h.sections.size, 0);
  assert.equal(h.disposed, 1);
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

// Fallback branch without ctx.on also defaults on and disposes cleanly.
const sections2 = new Map();
const d2 = mod.apply({ systemPrompt: { getSectionOrder: () => 9900, section: s => { sections2.set(s.name, s); return () => sections2.delete(s.name); } } }, {});
assert.equal(sections2.size, 2);
d2();
assert.equal(sections2.size, 0);

console.log('progress-check ok');
