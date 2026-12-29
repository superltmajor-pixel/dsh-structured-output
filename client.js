window.__ModuleLoader__.load({
  id: 'dsh-structured-output',
  factory(require) {
    const React = require('react')
    const { createElement: h, useState, useRef, useEffect, useCallback, useSyncExternalStore } = React
    const ns = 'dsh-structured-output'
    const entryId = 'dsh-structured-output'
    const modes = ['auto', 'brief', 'deep', 'report', 'chat']
    const strings = {
      zh: {
        title:'回答风格', settingsGroup:'回答偏好', inherit:'跟随全局', auto:'智能适配', brief:'简洁直接', deep:'深度解析', report:'专业报告', chat:'自然对话',
        defaultLabel:'默认回答风格', defaultHint:'新会话默认使用此风格，也可在会话中单独切换。', customTitle:'自定义回答风格', customHint:'按自己的表达习惯创建风格，之后可在会话里单独选用。',
        progressLabel:'过程进度汇报', progressHint:'多步任务中，先简短说明刚发现什么、接下来做什么。仅对 DeepSeek 模型生效。',
        addAction:'新建风格', create:'创建', save:'保存', cancel:'取消', edit:'编辑', remove:'删除', confirmTitle:'删除「{name}」？', confirmRemove:'确认删除',
        name:'风格名称', text:'表达偏好', example:'例如，先用一句话给出建议，再用具体例子说明理由。',
        hint:'只填写你希望的表达方式，不要写入敏感信息。最多 600 字。', deletion:'删除后，使用该风格的会话将改为跟随全局。若它是全局默认，将恢复「智能适配」。',
        empty:'还没有自定义风格。', newTitle:'新建回答风格', editTitle:'编辑回答风格',
        manageHint:'设置 → 通用设置 → 回答偏好',
        loading:'正在读取…', failed:'无法读取回答风格设置，请稍后重试。', denied:'当前没有修改回答风格的权限。',
        editConflict:'原风格已被修改或删除。草稿仍在这里，你可以用它新建风格，或取消后重新编辑。', useDraft:'用草稿新建', removeConflict:'风格已被修改或删除，已取消本次删除。',
        error:'未能保存，请重试。', conflict:'设置已变更，请重新选择后重试。', invalid:'请填写风格名称和表达偏好，名称不能与已有风格重复。', custom:'自定义',
      },
      en: {
        title:'Response style', settingsGroup:'Response preferences', inherit:'Use global default', auto:'Adaptive', brief:'Concise', deep:'In depth', report:'Professional report', chat:'Conversational',
        defaultLabel:'Default response style', defaultHint:'New conversations use this style. You can switch styles within a conversation.', customTitle:'Custom response styles', customHint:'Create styles for your own way of writing, then pick them in any conversation.',
        progressLabel:'Progress updates', progressHint:'For multi-step work, briefly say what you found and what happens next. Applies to DeepSeek models only.',
        addAction:'New style', create:'Create', save:'Save', cancel:'Cancel', edit:'Edit', remove:'Delete', confirmTitle:'Delete “{name}”?', confirmRemove:'Delete style',
        name:'Style name', text:'Writing preferences', example:'For example, give the recommendation first, then explain it with a concrete example.',
        hint:'Only describe how you want answers written. Do not include sensitive information. Up to 600 characters.', deletion:'Conversations using this style will follow the global default. Deleting the default restores Adaptive.',
        empty:'No custom styles yet.', newTitle:'New response style', editTitle:'Edit response style',
        manageHint:'Settings → General → Response preferences',
        loading:'Loading…', failed:'Could not load response style settings. Try again later.', denied:'You do not have permission to change response styles.',
        editConflict:'The original style changed or was deleted. Your draft is still here. Start a new style with it or cancel and reopen the editor.', useDraft:'Use draft for new style', removeConflict:'The style changed or was deleted. This deletion was canceled.',
        error:'Could not save. Try again.', conflict:'Settings changed. Choose again to retry.', invalid:'Enter a style name and writing preferences. The name must be unique.', custom:'Custom',
      },
    }
    const css = `
      .rs-summary,.rs-option{box-sizing:border-box;display:flex;align-items:center;gap:6px;width:100%;height:34px;flex:none;padding:0 8px;border:0;border-radius:var(--dsw-radius-md,8px);background:transparent;color:var(--dsw-alias-label-primary,inherit);font-family:inherit;font-size:13px;line-height:20px;font-weight:400;text-align:start;cursor:pointer}
      :is(.rs-summary,.rs-option):is(:hover,:focus-visible):enabled{background:var(--dsw-alias-interactive-bg-hover);outline:none}
      .rs-summary:disabled,.rs-option:disabled{opacity:.5;cursor:default}
      .rs-settings :focus-visible{outline:2px solid var(--dsw-alias-state-business-primary,Highlight);outline-offset:-2px}
      .rs-summary-label{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex:1;min-width:0}
      .rs-summary-value{color:var(--dsw-alias-label-tertiary,inherit);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0;max-width:62%;flex:0 1 auto}
      .rs-summary-chevron{width:12px;height:12px;color:var(--dsw-alias-label-tertiary,inherit);flex:none}
      .rs-pane{display:flex;flex-direction:column;min-width:0;color:var(--dsw-alias-label-primary,inherit);font-family:inherit}
      .rs-option-label{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .rs-option-mark{width:14px;height:14px;flex:none}
      .rs-pane-sep{height:.5px;background:var(--dsw-alias-border-l2,#8883);margin:4px 8px}
      .rs-pane-state,.rs-pane-hint,.rs-pane-note,.rs-pane-error{margin:0;padding:4px 8px;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary,inherit)}
      .rs-pane-hint{padding-top:8px;margin-top:4px;border-top:.5px solid var(--dsw-alias-border-l2,#8883);color:var(--dsw-alias-label-tertiary,inherit);overflow-wrap:anywhere}
      .rs-pane-error,.rs-settings .rs-error,.rs-settings .rs-note{color:var(--dsw-alias-state-error-primary,#c44)}
      .rs-settings{box-sizing:border-box;min-width:0;color:var(--dsw-alias-label-primary,inherit);font-size:14px;line-height:20px}
      .rs-settings *{box-sizing:border-box}
      .rs-settings button,.rs-settings input,.rs-settings textarea,.rs-settings select{font-family:inherit}
      .rs-settings.rs-state{padding:16px 0;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary,inherit)}
      .rs-setting-row{display:flex;align-items:center;justify-content:space-between;gap:24px;padding:16px 0;border-bottom:.5px solid var(--dsw-alias-border-l2,#8883)}
      .rs-setting-copy{min-width:0;flex:1}
      .rs-setting-title{font-size:14px;line-height:22px}
      .rs-setting-desc{margin-top:4px;font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary,var(--dsw-alias-label-secondary))}
      .rs-switch{box-sizing:border-box;display:inline-flex;align-items:center;flex:none;width:40px;height:24px;padding:2px;border:1px solid var(--dsw-alias-border-l2,#8883);border-radius:999px;background:var(--dsw-alias-bg-module-platform,var(--dsw-alias-bg-layer-2));cursor:pointer;transition:background .15s,border-color .15s}
      .rs-switch-thumb{display:block;width:18px;height:18px;border-radius:50%;background:var(--dsw-alias-label-tertiary,var(--dsw-alias-label-secondary));transition:transform .15s,background .15s}
      .rs-switch[aria-checked=true]{border-color:transparent;background:var(--dsw-alias-state-business-primary,Highlight)}
      .rs-switch[aria-checked=true] .rs-switch-thumb{background:#fff;transform:translateX(16px)}
      .rs-switch:disabled{opacity:.45;cursor:default}
      .rs-select,.rs-add{height:36px;padding:0 14px;border:0;border-radius:var(--dsw-radius-md,8px);background:var(--dsw-alias-bg-module-platform,var(--dsw-alias-bg-layer-2));color:var(--dsw-alias-label-primary);font-size:14px;line-height:22px;cursor:pointer}
      .rs-select{min-width:112px;max-width:min(220px,50%);text-overflow:ellipsis}
      .rs-select:disabled{opacity:.5;cursor:default}
      .rs-select option{color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-layer-1)}
      @supports (appearance:base-select) and selector(::picker(select)){
        .rs-select,.rs-select::picker(select){appearance:base-select}
        .rs-select{align-items:center;gap:12px;white-space:nowrap;overflow:hidden}
        .rs-select::picker-icon{content:'';flex:none;width:6px;height:6px;margin:-3px 2px 0 auto;border:solid currentColor;border-width:0 1.5px 1.5px 0;transform:rotate(45deg)}
        .rs-select::picker(select){box-sizing:border-box;min-width:min(160px,calc(100vw - 24px));max-width:min(320px,calc(100vw - 24px));max-height:min(320px,45vh);overflow-y:auto;margin-block:4px;padding:4px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-lg,12px);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);box-shadow:var(--dsw-elevation-prominent)}
        .rs-select option{display:flex;align-items:center;gap:12px;min-height:34px;padding:6px 8px;border-radius:var(--dsw-radius-md,8px);font:inherit;font-size:13px;line-height:20px;white-space:normal;overflow-wrap:anywhere;cursor:pointer}
        .rs-select option::checkmark{order:1;margin-inline-start:auto;color:currentColor}
        .rs-select option:is(:hover,:focus-visible){outline:none;background:var(--dsw-alias-interactive-bg-hover)}
      }
      .rs-add{display:inline-flex;align-items:center;gap:6px;flex:none}
      .rs-add svg{width:14px;height:14px}
      .rs-add:hover:enabled,.rs-select:hover:enabled{background:var(--dsw-alias-interactive-bg-hover)}
      .rs-add:disabled,.rs-link:disabled,.rs-btn:disabled,.rs-primary:disabled{opacity:.45;cursor:default}
      .rs-custom-list{list-style:none;margin:0;padding:0}
      .rs-custom-item{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:10px 0}
      .rs-custom-item+.rs-custom-item{border-top:.5px solid var(--dsw-alias-border-l2,#8883)}
      .rs-custom-main{flex:1;min-width:0}
      .rs-custom-name{font-size:14px;line-height:20px;overflow-wrap:anywhere}
      .rs-custom-preview{margin-top:2px;max-width:680px;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary,inherit);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .rs-actions{display:flex;align-items:center;gap:2px;flex:none}
      .rs-link{height:28px;padding:0 8px;border:0;border-radius:var(--dsw-radius-sm,6px);background:transparent;color:var(--dsw-alias-label-secondary,inherit);font-size:13px;line-height:20px;cursor:pointer}
      .rs-link:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover,#8882);color:var(--dsw-alias-label-primary,inherit)}
      .rs-link.rs-danger{color:var(--dsw-alias-state-error-primary,#c44)}
      .rs-empty{margin:0;padding:12px 0 16px;font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary,inherit)}
      .rs-confirm{padding:12px 14px;margin:4px 0 14px;border:.5px solid var(--dsw-alias-border-l2,#8883);border-radius:var(--dsw-radius-lg,12px)}
      .rs-confirm-title{margin:0;font-size:13px;line-height:20px;font-weight:500;overflow-wrap:anywhere}
      .rs-confirm p{margin:4px 0 0;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary,inherit)}
      .rs-confirm-actions{display:flex;justify-content:flex-end;gap:6px;margin-top:10px}
      .rs-editor{margin:4px 0 16px;padding:12px 14px 14px;border:.5px solid var(--dsw-alias-border-l2,#8883);border-radius:var(--dsw-radius-lg,12px)}
      .rs-editor-title{margin-bottom:8px;font-size:14px;line-height:20px;font-weight:500}
      .rs-field{display:block;margin-top:10px}
      .rs-label{display:block;margin-bottom:4px;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary,inherit)}
      .rs-input,.rs-textarea{display:block;width:100%;max-width:560px;border:.5px solid var(--dsw-alias-border-l1,#8885);border-radius:var(--dsw-radius-md,8px);background:transparent;color:inherit;font-size:14px;line-height:20px;padding:7px 9px}
      .rs-input{height:34px}
      .rs-textarea{min-height:88px;line-height:22px;resize:vertical}
      .rs-input::placeholder,.rs-textarea::placeholder{color:var(--dsw-alias-label-tertiary,inherit);opacity:.8}
      .rs-hint{max-width:560px;margin:8px 0 0;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary,inherit)}
      .rs-editor-actions{display:flex;justify-content:flex-end;gap:6px;margin-top:12px}
      .rs-btn,.rs-primary{height:32px;padding:0 14px;border-radius:var(--dsw-radius-md,8px);font-size:13px;line-height:20px;cursor:pointer}
      .rs-btn{border:.5px solid var(--dsw-alias-border-l1,#8885);background:transparent;color:inherit}
      .rs-btn:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover,#8882)}
      .rs-primary{border:0;background:var(--dsw-alias-state-business-primary,Highlight);color:var(--dsw-alias-label-on-business-primary,#fff)}
      .rs-primary:hover:not(:disabled){filter:brightness(1.06)}
      .rs-settings .rs-error,.rs-settings .rs-note{margin:10px 0 0;padding:0 0 12px;font-size:12px;line-height:18px}
      @media(max-width:520px){
        .rs-setting-row{align-items:flex-start;flex-direction:column;gap:10px}
        .rs-select,.rs-add{width:100%;max-width:none}
        .rs-select{padding:0 8px}
        .rs-add{justify-content:center}
        .rs-custom-item{align-items:flex-start;flex-direction:column;gap:4px}
        .rs-custom-preview{max-width:none;width:100%}
        .rs-actions{margin-left:-8px}
      }
      @media(prefers-reduced-motion:reduce){.rs-settings *,.rs-summary,.rs-option{transition:none!important}}
    `
    function parsePreferences(value) {
      if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error('missing settings')
      const raw = value.preferences
      if (raw !== undefined && typeof raw !== 'string') throw Error('invalid preferences')
      const obj = raw && raw.trim() ? JSON.parse(raw) : {}
      if (!obj || typeof obj !== 'object' || Array.isArray(obj)) throw Error('invalid preferences')
      const { custom = [], sessions = {}, default: fallback = 'auto' } = obj
      if (!Array.isArray(custom) || !custom.every(x => typeof x?.id === 'string' && typeof x.name === 'string' && typeof x.text === 'string') ||
        !sessions || typeof sessions !== 'object' || Array.isArray(sessions) || typeof fallback !== 'string') throw Error('invalid preferences')
      return { default: fallback, custom, sessions }
    }
    function useForm(form) {
      const subscribe = useCallback(listener => form.subscribe(listener), [form])
      const snapshot = useCallback(() => form.getSnapshot(), [form])
      return useSyncExternalStore(subscribe, snapshot, snapshot)
    }
    function resolveLabel(prefs, t, id) {
      if (typeof id !== 'string') return ''
      if (modes.includes(id)) return t(id)
      return prefs.custom.find(x => x.id === id)?.name || ''
    }
    function makeId() {
      const parts = globalThis.crypto?.getRandomValues
        ? Array.from(crypto.getRandomValues(new Uint32Array(4)), n => n.toString(16).padStart(8, '0'))
        : Array.from({ length: 4 }, () => Math.random().toString(16).slice(2, 10).padEnd(8, '0'))
      return 'custom-' + parts.join('')
    }
    function usePreferences(form) {
      const snapshot = useForm(form)
      const [busy, setBusy] = useState(false)
      const [error, setError] = useState('')
      let phase = 'loading', prefs = null, writable = false
      if (snapshot && snapshot.status !== 'loading') {
        try {
          if (snapshot.status === 'ready') { prefs = parsePreferences(snapshot.value); writable = snapshot.writable === true; phase = 'ready' }
          else phase = 'unavailable'
        } catch { phase = 'unavailable' }
      }
      const progressUpdates = snapshot?.status === 'ready' ? snapshot.value?.progressUpdates !== false : true
      async function write(ops) {
        if (busy) return false
        setBusy(true); setError('')
        try {
          // Fence every write (including the standalone progress switch) against the revision this pane read.
          const revision = snapshot?.revision
          if (!Number.isInteger(revision)) { setError('conflict'); return false }
          const ok = await form.mutate(ops, revision)
          if (!ok) setError('conflict')
          return ok
        } catch { setError('error'); return false }
        finally { setBusy(false) }
      }
      async function save(next) {
        // Fence the whole preferences blob against the revision this pane read.
        // Without the explicit revision the host substitutes its latest revision,
        // so an older settings pane or model menu could overwrite a newer choice.
        return write([{ op: 'set', path: ['preferences'], value: JSON.stringify(next) }])
      }
      async function saveProgress(enabled) {
        return write([{ op: 'set', path: ['progressUpdates'], value: enabled }])
      }
      return { phase, prefs, writable, busy, error, setError, save, saveProgress, progressUpdates }
    }
    function tickIcon() {
      return h('svg', { className: 'rs-option-mark', width: 14, height: 14, viewBox: '0 0 12 12', fill: 'none', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true }, h('path', { d: 'M2 6.2 4.8 9 10 3' }))
    }
    function StyleSummary({ t, sessionId, form, openPane, locked }) {
      const { phase, prefs } = usePreferences(form)
      let value = phase === 'loading' ? '…' : '—'
      if (phase === 'ready') {
        const override = resolveLabel(prefs, t, prefs.sessions[sessionId])
        value = override || resolveLabel(prefs, t, prefs.default) || t('auto')
      }
      function open() { if (!locked) openPane({ key: 'response-style', title: t('title') }) }
      return h('button', { type: 'button', role: 'menuitem', className: 'rs-summary', disabled: Boolean(locked), onClick: open, 'data-model-menu-pane': 'response-style', 'data-rs-summary': '', title: t('title') + ': ' + value },
        h('span', { className: 'rs-summary-label' }, t('title')),
        h('span', { className: 'rs-summary-value' }, value),
        h('svg', { className: 'rs-summary-chevron', width: 12, height: 12, viewBox: '0 0 12 12', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true }, h('path', { d: 'm4.5 2.5 3.5 3.5-3.5 3.5' })))
    }
    function StylePane({ t, sessionId, form, dismiss, locked }) {
      const { phase, prefs, writable, busy, error, save } = usePreferences(form)
      const paneRef = useRef(null)
      const disabled = Boolean(locked) || busy || !writable
      useEffect(() => {
        if (phase === 'ready' && !busy && error) {
          paneRef.current?.querySelector('[role="menuitemradio"][aria-checked="true"]:not([disabled])')?.focus({ preventScroll: true })
        }
      }, [phase, busy, error])
      if (phase === 'loading') return h('div', { className: 'rs-pane', 'data-rs-pane': '' }, h('p', { className: 'rs-pane-state', role: 'status' }, t('loading')))
      if (phase !== 'ready') return h('div', { className: 'rs-pane', 'data-rs-pane': '' }, h('p', { className: 'rs-pane-error', role: 'alert' }, t('failed')))
      const rawOverride = prefs.sessions[sessionId]
      const selected = resolveLabel(prefs, t, rawOverride) ? rawOverride : undefined
      async function choose(id) {
        if (disabled) return
        if ((id || undefined) === selected && rawOverride === id) { dismiss?.(); return }
        const sessions = { ...prefs.sessions }
        if (id) sessions[sessionId] = id
        else delete sessions[sessionId]
        const ok = await save({ ...prefs, sessions })
        if (ok) dismiss?.()
      }
      function option(id, name) {
        const key = id || 'inherit'
        const checked = id === selected
        return h('button', { key, type: 'button', role: 'menuitemradio', 'aria-checked': checked, disabled, autoFocus: checked && !disabled, className: 'rs-option', title: name, onClick: () => choose(id), 'data-rs-option': key },
          h('span', { className: 'rs-option-label' }, name),
          checked ? tickIcon() : null)
      }
      const rows = [
        option(undefined, t('inherit') + ' · ' + (resolveLabel(prefs, t, prefs.default) || t('auto'))),
        h('div', { key: 'builtin-sep', className: 'rs-pane-sep', role: 'separator' }),
        ...modes.map(id => option(id, t(id))),
      ]
      if (prefs.custom.length) {
        rows.push(h('div', { key: 'custom-sep', className: 'rs-pane-sep', role: 'separator' }))
        for (const item of prefs.custom) rows.push(option(item.id, item.name))
      }
      rows.push(h('p', { key: 'manage-hint', className: 'rs-pane-hint' }, t('manageHint')))
      if (error) rows.push(h('p', { key: 'error', className: 'rs-pane-error', role: 'alert' }, t(error)))
      if (!writable && !error) rows.push(h('p', { key: 'denied', className: 'rs-pane-note' }, t('denied')))
      return h('div', { className: 'rs-pane', 'data-rs-pane': '', ref: paneRef }, rows)
    }
    function StyleSettings({ t, form }) {
      const { phase, prefs, writable, busy, error, setError, save, saveProgress, progressUpdates } = usePreferences(form)
      const [draft, setDraft] = useState(null)
      const [pendingRemoval, setPendingRemoval] = useState(null)
      const firstField = useRef(null)
      const uid = React.useId().replace(/:/g, '')
      const nameId = 'rs-name-' + uid, textId = 'rs-text-' + uid
      // A refreshed form revision can coexist with a draft based on older content.
      const unchanged = item => prefs.custom.some(x => x.id === item.id && x.name === item.name && x.text === item.text)
      const removalConflict = phase === 'ready' && pendingRemoval && !unchanged(pendingRemoval)
      useEffect(() => { if (draft) firstField.current?.focus() }, [draft?.id])
      useEffect(() => {
        if (removalConflict && !busy) { setPendingRemoval(null); setError('removeConflict') }
      }, [removalConflict, busy])
      if (phase === 'loading') return h('div', { className: 'rs-settings rs-state', role: 'status', 'data-rs-settings': '' }, t('loading'))
      if (phase !== 'ready') return h('div', { className: 'rs-settings', 'data-rs-settings': '' }, h('p', { className: 'rs-error', role: 'alert' }, t('failed')))
      const locked = busy || !writable
      const editConflict = draft?.original && !unchanged(draft.original)
      const confirmItem = removalConflict ? null : pendingRemoval
      const listBusy = locked || Boolean(draft) || Boolean(confirmItem)
      const selectValue = resolveLabel(prefs, t, prefs.default) ? prefs.default : 'auto'
      async function changeDefault(event) {
        const id = event.target.value
        if (id === prefs.default) return
        await save({ ...prefs, default: id })
      }
      function startCreate() {
        const base = draft?.name.trim() ?? ''
        let name = base
        if (base) {
          const taken = new Set([...modes.map(id => t(id)), ...prefs.custom.map(x => x.name.trim())])
          for (let n = 2; taken.has(name); n++) {
            const suffix = ` (${n})`
            // Respect maxLength without cutting a surrogate pair in half.
            name = base.slice(0, 28 - suffix.length).replace(/[\uD800-\uDBFF]$/, '').trimEnd() + suffix
          }
        }
        setDraft({ id: '', name, text: draft?.text ?? '' })
        setError('')
      }
      function startEdit(item) { setDraft({ id: item.id, name: item.name, text: item.text, original: item }); setError('') }
      function startRemove(item) { setPendingRemoval(item); setError('') }
      async function submit(event) {
        event.preventDefault()
        if (locked || !draft || editConflict) return
        const name = draft.name.trim(), text = draft.text.trim()
        if (!name || !text || modes.some(id => t(id) === name) || prefs.custom.some(x => x.id !== draft.id && x.name.trim() === name)) { setError('invalid'); return }
        const item = { id: draft.id || makeId(), name, text }
        const next = draft.id
          ? { ...prefs, custom: prefs.custom.map(x => x.id === item.id ? item : x) }
          : { ...prefs, custom: [...prefs.custom, item] }
        const ok = await save(next)
        if (ok) { setDraft(null); setError('') }
      }
      async function removeConfirmed() {
        if (locked || !confirmItem) return
        const id = confirmItem.id
        const next = {
          ...prefs,
          default: prefs.default === id ? 'auto' : prefs.default,
          custom: prefs.custom.filter(x => x.id !== id),
          sessions: Object.fromEntries(Object.entries(prefs.sessions).filter(([, v]) => v !== id)),
        }
        const ok = await save(next)
        if (ok) { setPendingRemoval(null); setError('') }
      }
      const children = [
        h('div', { key: 'default-row', className: 'rs-setting-row' },
          h('div', { className: 'rs-setting-copy' },
            h('div', { className: 'rs-setting-title' }, t('defaultLabel')),
            h('div', { className: 'rs-setting-desc' }, t('defaultHint'))),
          h('select', { className: 'rs-select', 'aria-label': t('defaultLabel'), value: selectValue, disabled: locked, onChange: changeDefault, 'data-rs-default': '' },
            h('option', { value: 'auto' }, t('auto')),
            ...modes.filter(id => id !== 'auto').map(id => h('option', { key: id, value: id }, t(id))),
            ...prefs.custom.map(x => h('option', { key: 'custom:' + x.id, value: x.id }, x.name)))),
        h('div', { key: 'progress-row', className: 'rs-setting-row' },
          h('div', { className: 'rs-setting-copy' },
            h('div', { className: 'rs-setting-title' }, t('progressLabel')),
            h('div', { className: 'rs-setting-desc' }, t('progressHint'))),
          h('button', { type: 'button', role: 'switch', className: 'rs-switch', 'aria-checked': progressUpdates, 'aria-label': t('progressLabel'), disabled: locked, onClick: () => saveProgress(!progressUpdates), 'data-rs-progress': '' },
            h('span', { className: 'rs-switch-thumb' }))),
        h('div', { key: 'custom-head', className: 'rs-setting-row' },
          h('div', { className: 'rs-setting-copy' },
            h('div', { className: 'rs-setting-title' }, t('customTitle')),
            h('div', { className: 'rs-setting-desc' }, t('customHint'))),
          h('button', { type: 'button', className: 'rs-add', disabled: listBusy, onClick: startCreate, 'data-rs-add': '' },
            h('svg', { viewBox: '0 0 14 14', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', 'aria-hidden': true }, h('path', { d: 'M7 2.5v9M2.5 7h9' })), t('addAction'))),
      ]
      if (!prefs.custom.length) {
        children.push(h('p', { key: 'empty', className: 'rs-empty' }, t('empty')))
      } else {
        children.push(h('ul', { key: 'custom-list', className: 'rs-custom-list', 'aria-label': t('customTitle') },
          ...prefs.custom.map(item => h('li', { key: item.id, className: 'rs-custom-item', 'data-rs-custom': item.id },
            h('div', { className: 'rs-custom-main' },
              h('div', { className: 'rs-custom-name' }, item.name),
              h('div', { className: 'rs-custom-preview', title: item.text }, item.text)),
            h('div', { className: 'rs-actions' },
              h('button', { type: 'button', className: 'rs-link', disabled: listBusy, onClick: () => startEdit(item), 'aria-label': t('edit') + ' ' + item.name }, t('edit')),
              h('button', { type: 'button', className: 'rs-link rs-danger', disabled: listBusy, onClick: () => startRemove(item), 'aria-label': t('remove') + ' ' + item.name }, t('remove')))))))
      }
      if (confirmItem) {
        children.push(h('div', { key: 'confirm', className: 'rs-confirm', role: 'group', 'aria-label': t('confirmTitle').replace('{name}', confirmItem.name), 'data-rs-confirm': confirmItem.id },
          h('p', { className: 'rs-confirm-title' }, t('confirmTitle').replace('{name}', confirmItem.name)),
          h('p', null, t('deletion')),
          h('div', { className: 'rs-confirm-actions' },
            h('button', { type: 'button', className: 'rs-btn', disabled: busy, onClick: () => { setPendingRemoval(null); setError('') } }, t('cancel')),
            h('button', { type: 'button', className: 'rs-primary', disabled: locked, onClick: removeConfirmed, 'data-rs-confirm-delete': '' }, t('confirmRemove')))))
      }
      if (draft) {
        children.push(h('form', { key: 'editor', className: 'rs-editor', onSubmit: submit, noValidate: true, 'data-rs-editor': draft.id ? 'edit' : 'new' },
          h('div', { className: 'rs-editor-title' }, draft.id ? t('editTitle') : t('newTitle')),
          h('label', { className: 'rs-field', htmlFor: nameId },
            h('span', { className: 'rs-label' }, t('name')),
            h('input', { id: nameId, ref: firstField, className: 'rs-input', value: draft.name, maxLength: 28, disabled: busy, 'data-rs-name': '', onChange: e => { setDraft({ ...draft, name: e.target.value }); setError('') } })),
          h('label', { className: 'rs-field', htmlFor: textId },
            h('span', { className: 'rs-label' }, t('text')),
            h('textarea', { id: textId, className: 'rs-textarea', rows: 4, value: draft.text, maxLength: 600, disabled: busy, placeholder: t('example'), 'data-rs-text': '', onChange: e => { setDraft({ ...draft, text: e.target.value }); setError('') } })),
          h('p', { className: 'rs-hint' }, t('hint')),
          editConflict && !busy ? h('p', { className: 'rs-error', role: 'alert' }, t('editConflict')) : null,
          h('div', { className: 'rs-editor-actions' },
            h('button', { type: 'button', className: 'rs-btn', disabled: busy, onClick: () => { setDraft(null); setError('') } }, t('cancel')),
            editConflict
              ? h('button', { type: 'button', className: 'rs-primary', disabled: locked, onClick: startCreate, 'data-rs-use-draft': '' }, t('useDraft'))
              : h('button', { type: 'submit', className: 'rs-primary', disabled: locked, 'data-rs-submit': '' }, draft.id ? t('save') : t('create')))))
      }
      if (error) children.push(h('p', { key: 'error', className: 'rs-error', role: 'alert' }, t(error)))
      if (!writable) children.push(h('p', { key: 'denied', className: 'rs-note' }, t('denied')))
      return h('div', { className: 'rs-settings', 'data-rs-settings': '' }, children)
    }
    return {
      inject: ['slots', 'locale', 'configForms'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(ns, strings))
        const t = ctx.locale.bind(ns)
        const form = ctx.configForms.get(entryId)
        // Drilling into a pane unmounts the root row. Each slot owns its styles.
        const styled = Component => props => h(React.Fragment, null,
          h('style', null, css), h(Component, { ...props, form }))
        ctx.slots.inject('conversation.input.model.options', () => ctx.slots.register(
          { name: 'conversation.input.model.options', id: 'response-style', order: -1, locale: ns },
          styled(StyleSummary)))
        ctx.slots.inject('conversation.input.model.pane', () => ctx.slots.register(
          { name: 'conversation.input.model.pane', key: 'response-style', locale: ns },
          styled(StylePane)))
        ctx.slots.inject('settings.general.group', () => ctx.slots.register(
          { name: 'settings.general.group', id: 'response-style', order: 35, locale: ns, label: () => t('settingsGroup') },
          styled(StyleSettings)))
      },
    }
  },
})
