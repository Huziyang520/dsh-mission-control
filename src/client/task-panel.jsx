import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { api } from './api.js'
import { applySnapshot } from './store.js'
import {
  PRESETS, addReminder as addReminderToForm, defaultForm, formFromConfig, formToConfig, presetForm, toLocalInput,
} from './task-form.js'
import { CloseIcon, MissionIcon, PlusIcon, TrashIcon } from './icons.jsx'

const DRAFT_KEY = 'dsh-mission-control:draft:v1'

function loadDraft(state) {
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (parsed && parsed.limit && parsed.end && parsed.report && Array.isArray(parsed.reminders)) return parsed
    }
  } catch { /* localStorage may be unavailable */ }
  if (state?.task?.config) {
    try { const fromConfig = formFromConfig(state.task.config); if (fromConfig) return fromConfig } catch { /* fall through */ }
  }
  return defaultForm()
}

function saveDraft(form) {
  try { window.localStorage.setItem(DRAFT_KEY, JSON.stringify(form)) } catch { /* unavailable */ }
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
  const [form, setForm] = useState(() => loadDraft(state))
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState(null)

  useEffect(() => { saveDraft(form) }, [form])
  useEffect(() => {
    const onKey = (event) => { if (event.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  const patch = (updater) => { setForm(previous => updater({ ...previous, presetId: null })) }

  const apply = async () => {
    if (busy) return
    const built = formToConfig(form)
    if (!built.ok) { setFeedback({ kind: 'bad', text: built.message }); return }
    setBusy(true); setFeedback(null)
    const result = await api.setTask(sessionId, built.config)
    setBusy(false)
    if (result.ok) {
      applySnapshot(sessionId, result.value)
      setFeedback({ kind: 'ok', text: result.value.task === null ? t('panel.stopped') : (result.value.task.phase === 'armed' ? t('panel.appliedArmed') : t('panel.saved')) })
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

  const width = typeof window === 'undefined' ? 720 : Math.min(760, window.innerWidth - 24)
  const left = typeof window === 'undefined' ? 24 : Math.min(Math.max(12, anchorRect?.left ?? 24), window.innerWidth - width - 12)
  const bottom = typeof window === 'undefined' ? 100 : Math.max(12, window.innerHeight - (anchorRect?.top ?? window.innerHeight - 100) + 8)
  const style = { left, bottom, width, maxHeight: Math.min(700, Math.max(360, window.innerHeight - bottom - 16)) }

  const panel = (
    <div className="mc-root mc-panel" role="dialog" aria-label={t('mc.configure')} style={style}>
      <div className="mc-panel-head">
        <div className="mc-panel-head-main">
          <h3 className="mc-panel-title"><span className="mc-plan-icon"><MissionIcon size={18} /></span>{t('mc.title')} · {t('mc.configure')}</h3>
          <p className="mc-panel-sub">{t('panel.subtitle')}</p>
        </div>
        <button type="button" className="mc-btn mc-btn-quiet mc-btn-icon" aria-label={t('panel.close')} onClick={onClose}><CloseIcon size={16} /></button>
      </div>

      <div className="mc-panel-scroll">
        <div className="mc-presets">
          <span className="mc-section-title">{t('panel.presets')}</span>
          {PRESETS.map(preset => (
            <button type="button" key={preset.id} className={`mc-preset${form.presetId === preset.id ? ' mc-selected' : ''}`}
              onClick={() => { setForm(presetForm(preset.id)); setFeedback(null) }}>{t(preset.labelKey)}</button>
          ))}
        </div>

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
              onClick={() => setForm(previous => addReminderToForm({ ...previous, presetId: null }))}>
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

      <div className="mc-panel-foot">
        {feedback !== null && <span className={`mc-feedback ${feedback.kind === 'ok' ? 'mc-ok' : 'mc-bad'}`} role="status">{feedback.text}</span>}
        <span className="mc-spacer" />
        <span className="mc-muted">{t('panel.remember')}</span>
        <button type="button" className="mc-btn mc-btn-quiet" disabled={busy} onClick={reset}>{t('panel.reset')}</button>
        <button type="button" className="mc-btn mc-btn-danger" disabled={busy} onClick={stop}>{t('panel.stop')}</button>
        <button type="button" className="mc-btn mc-btn-primary" disabled={busy} onClick={apply}>{busy ? t('panel.applying') : t('panel.apply')}</button>
      </div>
    </div>
  )

  return typeof document !== 'undefined' ? createPortal(panel, document.body) : panel
}
