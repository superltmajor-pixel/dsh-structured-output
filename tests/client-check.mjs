// Load the browser bundle with a tiny hooks renderer. No browser or user settings needed.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8');
let registration;
const Fragment = Symbol('Fragment');
const hooks = { states: [], refs: [], cursor: 0, refCursor: 0 };

function h(type, props, ...children) {
  const normalized = { ...(props || {}), children: children.flat(Infinity) };
  return typeof type === 'function' ? type(normalized) : { type, props: normalized };
}

const React = {
  Fragment,
  createElement: h,
  useState(initial) {
    const index = hooks.cursor++;
    if (!(index in hooks.states)) hooks.states[index] = typeof initial === 'function' ? initial() : initial;
    const set = value => { hooks.states[index] = typeof value === 'function' ? value(hooks.states[index]) : value; };
    return [hooks.states[index], set];
  },
  useRef(initial) {
    const index = hooks.refCursor++;
    if (!(index in hooks.refs)) hooks.refs[index] = { current: initial };
    return hooks.refs[index];
  },
  useEffect(run) { hooks.effects.push(run); },
  useCallback(fn) { return fn; },
  useSyncExternalStore(_subscribe, snapshot) { return snapshot(); },
  useId() { return ':rs-test:'; },
};

vm.runInNewContext(source, {
  window: { __ModuleLoader__: { load(entry) { registration = entry; } } },
  crypto: globalThis.crypto,
  console,
});
assert.equal(registration?.id, 'dsh-structured-output');
const client = registration.factory(name => {
  assert.equal(name, 'react');
  return React;
});
assert.equal(client.inject.includes('configForms'), true);

function setup(state, mutate) {
  const components = new Map();
  const form = { getSnapshot: () => state.snapshot, subscribe: () => () => {}, mutate };
  client.apply({
    effect(run) { run(); },
    locale: { register() {}, bind: () => key => key },
    configForms: { get(id) { assert.equal(id, 'dsh-structured-output'); return form; } },
    slots: {
      inject(_name, register) { register(); },
      register(meta, component) { components.set(meta.name, component); return () => {}; },
    },
  });
  function render(name, props = {}, keepState = false) {
    if (!keepState) { hooks.states = []; hooks.refs = []; }
    hooks.cursor = 0; hooks.refCursor = 0; hooks.effects = [];
    const view = components.get(name)(props);
    for (const run of hooks.effects) run();
    return view;
  }
  return { form, render };
}

function findAll(node, predicate, found = []) {
  if (!node || typeof node !== 'object') return found;
  if (predicate(node)) found.push(node);
  for (const child of node.props?.children || []) findAll(child, predicate, found);
  return found;
}

const preferences = JSON.stringify({ default: 'auto', custom: [], sessions: {} });
let revision = 7;
const writes = [];
const state = { snapshot: { status: 'ready', value: { preferences }, writable: true, revision } };
const calls = setup(state, async (ops, expectedRevision) => {
  writes.push({ ops, expectedRevision });
  if (expectedRevision !== revision) return false;
  revision += 1;
  return true;
});

// A settings pane staged at revision 7 must send that fence, not the host's newer one.
const settings = calls.render('settings.general.group', { t: key => key });
const select = findAll(settings, node => node.type === 'select' && 'data-rs-default' in node.props)[0];
assert.ok(select, 'default style selector must render');
await select.props.onChange({ target: { value: 'brief' } });
assert.equal(writes.length, 1);
assert.equal(writes[0].expectedRevision, 7);
assert.deepEqual(JSON.parse(JSON.stringify(writes[0].ops)), [{
  op: 'set', path: ['preferences'], value: JSON.stringify({ default: 'brief', custom: [], sessions: {} }),
}]);
assert.equal(JSON.parse(writes[0].ops[0].value).default, 'brief');

// Another window saves first. The stale pane's fixed revision must fail and surface a conflict.
revision = 8;
state.snapshot = { ...state.snapshot, revision: 7 };
const stale = calls.render('settings.general.group', { t: key => key });
const staleSelect = findAll(stale, node => node.type === 'select' && 'data-rs-default' in node.props)[0];
await staleSelect.props.onChange({ target: { value: 'deep' } });
assert.equal(writes.length, 2);
assert.equal(writes[1].expectedRevision, 7, 'save must not silently borrow the host latest revision');
const afterConflict = calls.render('settings.general.group', { t: key => key }, true);
assert.ok(findAll(afterConflict, node => node.props?.role === 'alert')
  .some(node => [].concat(node.props.children).includes('conflict')));

// The model-menu pane uses the same guarded save path.
revision = 9;
state.snapshot = { status: 'ready', value: { preferences }, writable: true, revision: 9 };
const pane = calls.render('conversation.input.model.pane', { t: key => key, sessionId: 'session-1' });
const brief = findAll(pane, node => node.type === 'button' && node.props?.['data-rs-option'] === 'brief')[0];
assert.ok(brief, 'session style option must render');
await brief.props.onClick();
assert.equal(writes.length, 3);
assert.equal(writes[2].expectedRevision, 9);
assert.equal(JSON.parse(writes[2].ops[0].value).sessions['session-1'], 'brief');

// A missing revision is not a licence to fall back to the host's latest value.
revision = 10;
state.snapshot = { status: 'ready', value: { preferences }, writable: true };
const noRevision = calls.render('conversation.input.model.pane', { t: key => key, sessionId: 'session-2' });
const deep = findAll(noRevision, node => node.type === 'button' && node.props?.['data-rs-option'] === 'deep')[0];
await deep.props.onClick();
assert.equal(writes.length, 3);

// The progress switch shows the schema default (on) and saves only its own field with a revision fence.
let progressRevision = 20;
const progressWrites = [];
const progressState = { snapshot: { status: 'ready', value: { preferences }, writable: true, revision: 20 } };
const progressCalls = setup(progressState, async (ops, expectedRevision) => {
  progressWrites.push({ ops, expectedRevision });
  if (expectedRevision !== progressRevision) return false;
  progressRevision += 1;
  if (ops.length === 1 && ops[0].path?.[0] === 'progressUpdates') {
    progressState.snapshot = { ...progressState.snapshot, revision: progressRevision, value: { ...progressState.snapshot.value, progressUpdates: ops[0].value } };
  }
  return true;
});
const progressSwitch = () => findAll(progressCalls.render('settings.general.group', { t: key => key }), node => node.props?.['data-rs-progress'] !== undefined)[0];
assert.equal(progressSwitch().props.role, 'switch');
assert.equal(progressSwitch().props['aria-checked'], true);
await progressSwitch().props.onClick();
assert.equal(progressWrites.length, 1);
assert.equal(progressWrites[0].expectedRevision, 20);
assert.deepEqual(JSON.parse(JSON.stringify(progressWrites[0].ops)), [{ op: 'set', path: ['progressUpdates'], value: false }]);
assert.equal(progressSwitch().props['aria-checked'], false);

// A stale progress switch is rejected rather than flipping the value from another revision.
progressRevision = 22;
progressState.snapshot = { ...progressState.snapshot, revision: 21 };
await progressSwitch().props.onClick();
assert.equal(progressWrites.length, 2);
assert.equal(progressWrites[1].expectedRevision, 21);

// While a draft is open, useSyncExternalStore may deliver a newer revision.
const work = { id: 'custom-1', name: 'Work', text: 'Original' };
const other = { id: 'custom-2', name: 'Other', text: 'Other text' };
function editingWindow() {
  const state = {}, writes = [];
  function refresh(revision, custom, sessions = {}) {
    const preferences = JSON.stringify({ default: 'auto', custom, sessions });
    state.snapshot = { status: 'ready', value: { preferences }, writable: true, revision };
  }
  refresh(7, [work, other]);
  const { render } = setup(state, async (ops, revision) => {
    writes.push({ revision, ...JSON.parse(ops[0].value) });
    return revision === state.snapshot.revision;
  });
  function view(keep = true) {
    const tree = render('settings.general.group', { t: key => key }, keep);
    return (key, value) => findAll(tree, n => value === undefined ? key in n.props : n.props[key] === value)[0]?.props;
  }
  view(false);
  return { refresh, writes, view };
}
const submit = view => view()('data-rs-editor').onSubmit({ preventDefault() {} });
for (const updated of [[{ ...work, text: 'From B' }, other], [{ ...work, name: 'Renamed' }, other], [other]]) {
  const { refresh, writes, view } = editingWindow();
  view()('aria-label', 'edit Work').onClick();
  view()('data-rs-text').onChange({ target: { value: 'A draft' } });
  refresh(8, updated);
  assert.ok(view()('role', 'alert').children.includes('editConflict'));
  await submit(view); // An implicit form submission must not overwrite or recreate the style.
  assert.equal(writes.length, 0);
  assert.equal(view()('data-rs-text').value, 'A draft');
  view()('data-rs-use-draft').onClick();
  assert.equal(view()('data-rs-editor')['data-rs-editor'], 'new');
  const expectedName = updated.some(item => item.name === 'Work') ? 'Work (2)' : 'Work';
  assert.equal(view()('data-rs-name').value, expectedName);
  assert.equal(view()('data-rs-text').value, 'A draft');
  assert.equal(writes.length, 0);
  await submit(view);
  assert.equal(writes.length, 1);
  assert.equal(writes[0].custom.at(-1).name, expectedName);
  assert.deepEqual(writes[0].custom.slice(0, -1), updated);
  assert.notEqual(writes[0].custom.at(-1).id, work.id);
  assert.equal(writes[0].custom.at(-1).text, 'A draft');
}
{
  const { refresh, writes, view } = editingWindow();
  const prefix = 'a'.repeat(23);
  const name = prefix + '📎abc';
  view()('aria-label', 'edit Work').onClick();
  view()('data-rs-name').onChange({ target: { value: name } });
  refresh(9, [{ ...work, name }, { ...other, name: prefix + ' (2)' }]);
  view()('data-rs-use-draft').onClick();
  assert.equal(view()('data-rs-name').value, prefix + ' (3)');
  await submit(view);
  assert.equal(writes[0].custom.at(-1).name, prefix + ' (3)');
}
for (const updated of [[other], [{ ...work, text: 'From B' }, other]]) {
  const { refresh, writes, view } = editingWindow();
  view()('aria-label', 'remove Work').onClick();
  assert.ok(view()('data-rs-confirm'));
  refresh(8, updated);
  assert.equal(view()('data-rs-confirm'), undefined);
  const unlocked = view();
  assert.ok(unlocked('role', 'alert').children.includes('removeConflict'));
  assert.equal(unlocked('data-rs-add').disabled, false);
  assert.equal(unlocked('aria-label', 'edit Other').disabled, false);
  assert.equal(unlocked('aria-label', 'remove Other').disabled, false);
  assert.equal(writes.length, 0);
  unlocked('aria-label', 'remove Other').onClick();
  await view()('data-rs-confirm-delete').onClick();
  assert.deepEqual(writes[0].custom, updated.filter(item => item.id !== other.id));
}
{
  const { refresh, writes, view } = editingWindow();
  view()('aria-label', 'edit Work').onClick();
  view()('data-rs-text').onChange({ target: { value: 'My edit' } });
  const editedOther = { ...other, text: 'New' };
  refresh(8, [work, editedOther], { session: 'brief' });
  await submit(view);
  assert.deepEqual(writes, [{ revision: 8, default: 'auto', sessions: { session: 'brief' }, custom: [{ ...work, text: 'My edit' }, editedOther] }]);
  assert.equal(view()('data-rs-editor'), undefined);
}

console.log('client-check ok · revision fencing, draft preservation and confirmation conflicts');
