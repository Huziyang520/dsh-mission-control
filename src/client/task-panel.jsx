import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { api } from './api.js'
import { applySnapshot } from './store.js'
import { patchPrefs, useMissionPrefs } from './prefs.js'
import {
  PRESETS, addReminder as addReminderToForm, defaultForm, emptyForm, formFromConfig, formToConfig, presetForm, toLocalInput, toPresetForm,
} from './task-form.js'
import { CloseIcon, MissionIcon, PlusIcon, TrashIcon } from './icons.jsx'

function initialForm(prefs, state, sessionId) {
  const perSession = prefs?.drafts && typeof prefs.drafts === 'object' ? prefs.drafts[sessionId] : null
  const draft = perSession ?? prefs?.draft
  if (draft) {
    try { if (formToConfig(draft).ok) return draft } catch { /* fall through */ }
  }
  if (state?.task?.config) {
    try { const fromConfig = formFromConfig(state.task.config); if (fromConfig) return fromConfig } catch { /* fall through */ }
  }
  return defaultForm()
}

function validCustomPreset(preset) {
  if (!preset || typeof preset.id !== 'string' || typeof preset.name !== 'string' || !preset.name.trim()) return false
  try {
    return preset.form && typeof preset.form === 'object' && formToConfig(preset.form).ok
  } catch { return false }
}

function TimeSpecFields({ part, onChange, t, name }) {
  const disabled = !part.enabled
  return (
    <div className="mc-field-row" style={{ opacity: disabled ? 0.55 : 1 }}>
      <label className="mc-radio">
        <input type="radio" name={name} disabled={disabled} checked={part.mode === 'duration'}
          onChange={() => onChange({ ...part, mode: 'duration' })} />
        {t('panel.duration')}
      </label>
      <input className="mc-input" type="number" min="1" step="1" disabled={disabled || part.mode !== 'duration'}
        aria-label={t('panel.duration')} value={part.minutes}
        onChange={event => onChange({ ...part, minutes: event.target.value })} />
      <span>{t('panel.minutes')}</span>
      <span style={{ color: 'var(--dsw-alias-label-secondary)' }}>·</span>
      <label className="mc-radio">
        <input type="radio" name={name} disabled={disabled} checked={part.mode === 'deadline'}
          onChange={() => onChange({ ...part, mode: 'deadline', at: part.at || toLocalInput(Date.now() + 30 * 60_000) })} />
        {t('panel.deadline')}
      </label>
      <input className="mc-input" type="datetime-local" disabled={disabled || part.mode !== 'deadline'}
        aria-label={t('panel.deadline')} value={part.at}
        onChange={event => onChange({ ...part, at: event.target.value })} />
    </div>
  )
}

export function TaskPanel({ sessionId, state, t, anchorRect, onClose }) {
  const prefs = useMissionPrefs()
  const panelRef = useRef(null)
  const dragRef = useRef(null)
  const lastDrag = useRef(null)
  const [form, setForm] = useState(() => defaultForm())
  const [customPresets, setCustomPresets] = useState([])
  const [hydrated, setHydrated] = useState(false)
  const [showPresetSave, setShowPresetSave] = useState(false)
  const [presetName, setPresetName] = useState('')
  const [presetFeedback, setPresetFeedback] = useState(null)
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState(null)
  const [dragged, setDragged] = useState(null)

  useEffect(() => {
    if (hydrated || prefs === null) return
    setForm(initialForm(prefs, state, sessionId))
    setCustomPresets((prefs.presets ?? []).filter(validCustomPreset))
    setHydrated(true)
  }, [prefs, hydrated, state, sessionId])

  useEffect(() => {
    if (!hydrated) return undefined
    const timer = setTimeout(() => { void patchPrefs({ drafts: { [sessionId]: form } }) }, 300)
    return () => clearTimeout(timer)
  }, [form, hydrated, sessionId])

  useEffect(() => {
    if (dragged === null && prefs?.panelPosition) setDragged(prefs.panelPosition)
  }, [prefs?.panelPosition, dragged])

  useEffect(() => {
    const onKey = (event) => { if (event.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  // Editing a preset's fields keeps that preset selected; a keystroke must
  // not drop the user back to「无预设（不保存）」.
  const patch = (updater) => { setForm(previous => updater(previous)) }

  const apply = async () => {
    if (busy) return
    const built = formToConfig(form)
    if (!built.ok) { setFeedback({ kind: 'bad', text: built.message }); return }
    setBusy(true); setFeedback(null)
    const result = await api.setTask(sessionId, built.config)
    setBusy(false)
    if (result.ok) {
      // Persist the applied form before closing so the debounce is never lost
      // and reopening this session restores exactly what was applied.
      void patchPrefs({ drafts: { [sessionId]: form } })
      applySnapshot(sessionId, result.value)
      setFeedback({ kind: 'ok', text: result.value.task === null ? t('panel.stopped') : (result.value.task.phase === 'armed' ? t('panel.appliedArmed') : t('panel.saved')) })
      onClose()
    } else {
      setFeedback({ kind: 'bad', text: t('panel.error', { message: result.message }) })
    }
  }

  const stop = async () => {
    if (busy) return
    setBusy(true); setFeedback(null)
    const result = await api.stopTask(sessionId)
    setBusy(false)
    if (result.ok) { applySnapshot(sessionId, result.value); setFeedback({ kind: 'ok', text: t('panel.stopped') }) }
    else setFeedback({ kind: 'bad', text: t('panel.error', { message: result.message }) })
  }

  const reset = () => { setForm(defaultForm()); setFeedback(null) }
  const clearForm = () => { setForm(emptyForm()); setFeedback(null) }

  const applyPreset = (id) => {
    const builtin = PRESETS.find(preset => preset.id === id)
    if (builtin) { setForm(presetForm(id)); setFeedback(null); return }
    const custom = customPresets.find(preset => preset.id === id)
    if (custom) { setForm({ ...structuredClone(custom.form), presetId: id }); setFeedback(null) }
  }

  const beginPresetSave = () => {
    setPresetName(`我的预设 ${customPresets.length + 1}`)
    setPresetFeedback(null)
    setShowPresetSave(true)
  }

  const savePreset = () => {
    const name = presetName.trim()
    if (name === '') { setPresetFeedback({ kind: 'bad', text: t('panel.preset.nameRequired') }); return }
    const frozen = toPresetForm(form)
    if (!frozen.ok) { setPresetFeedback({ kind: 'bad', text: frozen.message }); return }
    const preset = { id: `custom:${Date.now()}`, name: name.slice(0, 60), form: frozen.form }
    const next = [...customPresets, preset]
    setCustomPresets(next)
    setForm(previous => ({ ...previous, presetId: preset.id }))
    setShowPresetSave(false)
    void patchPrefs({ presets: next }).then((result) => {
      setPresetFeedback(result.ok
        ? { kind: 'ok', text: t('panel.preset.saveOk') }
        : { kind: 'bad', text: t('panel.error', { message: result.message }) })
    })
  }

  const deletePreset = (id) => {
    const next = customPresets.filter(preset => preset.id !== id)
    setCustomPresets(next)
    setForm(previous => previous.presetId === id ? { ...previous, presetId: null } : previous)
    void patchPrefs({ presets: next }).then((result) => {
      if (!result.ok) setPresetFeedback({ kind: 'bad', text: t('panel.error', { message: result.message }) })
    })
  }

  // Save edits back to the selected custom preset (the old flow only had
  // 「新增预设」, so a modified preset could never be saved in place).
  const updateSelectedPreset = () => {
    const current = customPresets.find(preset => preset.id === form.presetId)
    if (!current) return
    const frozen = toPresetForm(form)
    if (!frozen.ok) { setPresetFeedback({ kind: 'bad', text: frozen.message }); return }
    const next = customPresets.map(preset => preset.id === current.id ? { ...preset, form: frozen.form } : preset)
    setCustomPresets(next)
    setPresetFeedback({ kind: 'ok', text: t('panel.preset.updated') })
    void patchPrefs({ presets: next }).then((result) => {
      if (!result.ok) setPresetFeedback({ kind: 'bad', text: t('panel.error', { message: result.message }) })
    })
  }
  const selectedCustomPreset = customPresets.find(preset => preset.id === form.presetId) ?? null

  const startPanelDrag = (event) => {
    if (event.button !== 0) return
    if (event.target && typeof event.target.closest === 'function' && event.target.closest('button')) return
    const panel = panelRef.current
    if (!panel) return
    const rect = panel.getBoundingClientRect()
    dragRef.current = { dx: event.clientX - rect.left, dy: event.clientY - rect.top, w: rect.width, h: rect.height }
    lastDrag.current = { x: rect.left, y: rect.top }
    try { event.currentTarget.setPointerCapture(event.pointerId) } catch { /* unavailable */ }
    event.preventDefault()
  }

  const movePanelDrag = (event) => {
    if (!dragRef.current) return
    const { dx, dy, w, h } = dragRef.current
    const x = Math.min(Math.max(8, event.clientX - dx), Math.max(8, window.innerWidth - w - 8))
    const y = Math.min(Math.max(8, event.clientY - dy), Math.max(8, window.innerHeight - h - 8))
    lastDrag.current = { x, y }
    setDragged({ x, y })
  }

  const endPanelDrag = (event) => {
    if (!dragRef.current) return
    dragRef.current = null
    try { event.currentTarget.releasePointerCapture(event.pointerId) } catch { /* unavailable */ }
    if (lastDrag.current) void patchPrefs({ panelPosition: lastDrag.current })
  }

  const width = typeof window === 'undefined' ? 720 : Math.min(760, window.innerWidth - 24)
  const left = typeof window === 'undefined' ? 24 : Math.min(Math.max(12, anchorRect?.left ?? 24), window.innerWidth - width - 12)
  const bottom = typeof window === 'undefined' ? 100 : Math.max(12, window.innerHeight - (anchorRect?.top ?? window.innerHeight - 100) + 8)
  const style = dragged
    ? {
        left: dragged.x, top: dragged.y, bottom: 'auto', width,
        maxHeight: Math.min(700, Math.max(300, (typeof window === 'undefined' ? 800 : window.innerHeight) - dragged.y - 16)),
      }
    : { left, bottom, width, maxHeight: Math.min(700, Math.max(360, window.innerHeight - bottom - 16)) }

  const panel = (
    <div ref={panelRef} className="mc-root mc-panel" role="dialog" aria-label={t('mc.configure')} style={style}>
      <div className="mc-panel-head mc-panel-drag" onPointerDown={startPanelDrag} onPointerMove={movePanelDrag} onPointerUp={endPanelDrag} onPointerCancel={endPanelDrag}>
        <div className="mc-panel-head-main">
          <h3 className="mc-panel-title"><span className="mc-plan-icon"><MissionIcon size={18} /></span>{t('mc.title')} · {t('mc.configure')}</h3>
          <p className="mc-panel-sub">{t('panel.subtitle')}</p>
        </div>
        <button type="button" className="mc-btn mc-btn-quiet mc-btn-icon" aria-label={t('panel.close')} onClick={onClose}><CloseIcon size={16} /></button>
      </div>

      <div className="mc-panel-scroll">
        <div className="mc-presets">
          <span className="mc-section-title">{t('panel.presets')}</span>
          <button type="button" className={`mc-preset${form.presetId === null ? ' mc-selected' : ''}`}
            onClick={() => { setForm(previous => ({ ...previous, presetId: null })); setFeedback(null) }}>{t('panel.preset.none')}</button>
          {PRESETS.map(preset => (
            <button type="button" key={preset.id} className={`mc-preset${form.presetId === preset.id ? ' mc-selected' : ''}`}
              onClick={() => applyPreset(preset.id)}>{t(preset.labelKey)}</button>
          ))}
          {customPresets.map(preset => (
            <span className={`mc-preset-custom${form.presetId === preset.id ? ' mc-selected' : ''}`} key={preset.id}>
              <button type="button" className="mc-preset-main" onClick={() => applyPreset(preset.id)}>{preset.name}</button>
              <button type="button" className="mc-preset-delete" aria-label={`${t('panel.preset.delete')}：${preset.name}`}
                onClick={() => deletePreset(preset.id)}><CloseIcon size={11} /></button>
            </span>
          ))}
          <button type="button" className="mc-preset mc-preset-add" onClick={beginPresetSave}><PlusIcon size={11} />{t('panel.preset.add')}</button>
        </div>
        {showPresetSave && (
          <div className="mc-preset-save">
            <input className="mc-input" value={presetName} aria-label={t('panel.preset.namePlaceholder')}
              placeholder={t('panel.preset.namePlaceholder')}
              onChange={event => { setPresetName(event.target.value); setPresetFeedback(null) }} />
            <button type="button" className="mc-btn mc-btn-primary" onClick={savePreset}>{t('panel.preset.save')}</button>
            <button type="button" className="mc-btn" onClick={() => setShowPresetSave(false)}>{t('panel.preset.cancel')}</button>
            {presetFeedback && <span className={`mc-feedback ${presetFeedback.kind === 'ok' ? 'mc-ok' : 'mc-bad'}`}>{presetFeedback.text}</span>}
          </div>
        )}
        {!showPresetSave && presetFeedback && <span className={`mc-feedback ${presetFeedback.kind === 'ok' ? 'mc-ok' : 'mc-bad'}`}>{presetFeedback.text}</span>}

        <section className="mc-section">
          <div className="mc-section-head">
            <label className="mc-label-toggle">
              <input type="checkbox" checked={form.limit.enabled}
                onChange={event => patch(previous => ({ ...previous, limit: { ...previous.limit, enabled: event.target.checked } }))} />
              {t('panel.limit.enable')}
            </label>
          </div>
          <p className="mc-section-hint">{t('panel.limit.hint')}</p>
          <TimeSpecFields part={form.limit} t={t} name="mc-limit-time-mode"
            onChange={limit => patch(previous => ({ ...previous, limit }))} />
        </section>

        <section className="mc-section">
          <div className="mc-section-head">
            <span className="mc-section-title">{t('panel.reminders.title')}</span>
            <button type="button" className="mc-btn mc-btn-quiet mc-btn-icon" style={{ marginLeft: 'auto' }}
              onClick={() => setForm(previous => addReminderToForm(previous))}>
              <PlusIcon size={14} />{t('panel.reminders.add')}
            </button>
          </div>
          {form.reminders.length === 0 && <div className="mc-empty">{t('panel.reminders.empty')}</div>}
          {form.reminders.map((reminder, index) => (
            <div className="mc-reminder-card" key={reminder.id ?? index}>
              <div className="mc-reminder-top">
                <select className="mc-select" value={reminder.kind}
                  onChange={event => patch(previous => {
                    const reminders = previous.reminders.map((item, i) => i === index ? { ...item, kind: event.target.value } : item)
                    return { ...previous, reminders }
                  })}>
                  <option value="before-limit">{t('panel.reminder.before-limit')}</option>
                  <option value="after-limit">{t('panel.reminder.after-limit')}</option>
                  <option value="after-start">{t('panel.reminder.after-start')}</option>
                </select>
                <input className="mc-input" type="number" min="0" step="1" value={reminder.minutes}
                  aria-label={t('panel.reminder.minutes')}
                  onChange={event => patch(previous => ({ ...previous, reminders: previous.reminders.map((item, i) => i === index ? { ...item, minutes: event.target.value } : item) }))} />
                <span>{t('panel.reminder.minutes')}</span>
                <button type="button" className="mc-btn mc-btn-quiet mc-btn-icon mc-remove" aria-label={t('panel.reminder.remove')}
                  onClick={() => patch(previous => ({ ...previous, reminders: previous.reminders.filter((_, i) => i !== index) }))}>
                  <TrashIcon size={14} />
                </button>
              </div>
              <textarea className="mc-textarea" value={reminder.text} placeholder={t('panel.reminder.messagePlaceholder')}
                onChange={event => patch(previous => ({ ...previous, reminders: previous.reminders.map((item, i) => i === index ? { ...item, text: event.target.value } : item) }))} />
            </div>
          ))}
        </section>

        <section className="mc-section">
          <div className="mc-section-head">
            <label className="mc-label-toggle">
              <input type="checkbox" checked={form.end.enabled}
                onChange={event => patch(previous => ({ ...previous, end: { ...previous.end, enabled: event.target.checked } }))} />
              {t('panel.end.enable')}
            </label>
          </div>
          <p className="mc-section-hint">{t('panel.end.hint')}</p>
          <TimeSpecFields part={form.end} t={t} name="mc-end-time-mode"
            onChange={end => patch(previous => ({ ...previous, end }))} />
        </section>

        <section className="mc-section">
          <div className="mc-section-head">
            <label className="mc-label-toggle">
              <input type="checkbox" checked={form.report.enabled}
                onChange={event => patch(previous => ({ ...previous, report: { ...previous.report, enabled: event.target.checked } }))} />
              {t('panel.report.enable')}
            </label>
          </div>
          <p className="mc-section-hint">{t('panel.report.hint')}</p>
          <div className="mc-field-row" style={{ opacity: form.report.enabled ? 1 : 0.55 }}>
            <label className="mc-radio"><input type="radio" name="report-mode" disabled={!form.report.enabled} checked={form.report.mode === 'once'}
              onChange={() => patch(previous => ({ ...previous, report: { ...previous.report, mode: 'once' } }))} />{t('panel.report.once')}</label>
            <label className="mc-radio"><input type="radio" name="report-mode" disabled={!form.report.enabled} checked={form.report.mode === 'interval'}
              onChange={() => patch(previous => ({ ...previous, report: { ...previous.report, mode: 'interval' } }))} />{t('panel.report.interval')}</label>
            <span style={{ marginLeft: 6 }}>{t('panel.report.first')}</span>
            <input className="mc-input" type="number" min="1" step="1" disabled={!form.report.enabled} value={form.report.firstMinutes}
              aria-label={t('panel.report.first')}
              onChange={event => patch(previous => ({ ...previous, report: { ...previous.report, firstMinutes: event.target.value } }))} />
            <span>{t('panel.minutes')}</span>
            {form.report.mode === 'interval' && <>
              <span>· {t('panel.report.every')}</span>
              <input className="mc-input" type="number" min="1" step="1" disabled={!form.report.enabled} value={form.report.everyMinutes}
                aria-label={t('panel.report.every')}
                onChange={event => patch(previous => ({ ...previous, report: { ...previous.report, everyMinutes: event.target.value } }))} />
              <span>{t('panel.minutes')}</span>
            </>}
          </div>
        </section>
      </div>

      {selectedCustomPreset && (
        <div className="mc-preset-savebar">
          <span className="mc-preset-savebar-text" title={t('panel.preset.updateHint')}>
            {t('mc.preset.current', { name: selectedCustomPreset.name })}
          </span>
          {presetFeedback && <span className={`mc-feedback ${presetFeedback.kind === 'ok' ? 'mc-ok' : 'mc-bad'}`} role="status">{presetFeedback.text}</span>}
          <button type="button" className="mc-btn mc-btn-primary" onClick={updateSelectedPreset}>{t('panel.preset.update')}</button>
        </div>
      )}

      <div className="mc-panel-foot">
        {feedback !== null && <span className={`mc-feedback ${feedback.kind === 'ok' ? 'mc-ok' : 'mc-bad'}`} role="status">{feedback.text}</span>}
        <span className="mc-spacer" />
        <span className="mc-muted">{t('panel.remember')}</span>
        <button type="button" className="mc-btn mc-btn-quiet" disabled={busy} onClick={clearForm}>{t('panel.clear')}</button>
        <button type="button" className="mc-btn mc-btn-quiet" disabled={busy} onClick={reset}>{t('panel.reset')}</button>
        <button type="button" className="mc-btn mc-btn-danger" disabled={busy} onClick={stop}>{t('panel.stop')}</button>
        <button type="button" className="mc-btn mc-btn-primary" disabled={busy} onClick={apply}>{busy ? t('panel.applying') : t('panel.apply')}</button>
      </div>
    </div>
  )

  if (typeof document === 'undefined') return panel
  return createPortal(
    <div className="mc-panel-backdrop" onPointerDown={event => {
      // Do not let portal events reach the dock root's drag handler through
      // the React tree (the dialog is not a DOM descendant of that dock).
      event.stopPropagation()
      if (event.target === event.currentTarget) onClose()
    }}>
      {panel}
    </div>,
    document.body,
  )
}
