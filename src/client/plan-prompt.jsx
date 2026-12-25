import { useEffect, useState } from 'react'
import { api } from './api.js'
import { applySnapshot } from './store.js'
import { CheckIcon, CloseIcon, PlanIcon } from './icons.jsx'

/** One prompt under exactly one completed answer (its turnTail). */
export function PlanPrompt({ sessionId, turnNumber, state, t }) {
  const plan = (state?.plans ?? []).find(item => item.turn === turnNumber) ?? null
  const [path, setPath] = useState(plan?.targetInput ?? state?.defaultPlanDir ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (!plan) return
    if (plan.stage === 'prompt' || plan.stage === 'error') {
      setPath(plan.targetInput ?? state?.defaultPlanDir ?? '')
      setError(null)
    }
  }, [plan?.stage, plan?.updatedAt, sessionId, turnNumber])

  if (!plan || !['prompt', 'error', 'ready', 'generating'].includes(plan.stage)) return null

  const apply = (result) => {
    if (result.ok) { applySnapshot(sessionId, result.value); setError(null) }
    else setError(result.message || String(result))
  }

  const generate = async () => {
    if (busy) return
    if (path.trim() === '') { setError(t('plan.emptyPath')); return }
    setBusy(true); setError(null)
    const result = await api.requestPlan(sessionId, path.trim(), turnNumber)
    setBusy(false)
    apply(result)
  }

  const dismiss = async () => {
    if (busy) return
    setBusy(true)
    const result = await api.dismissPlan(sessionId, turnNumber)
    setBusy(false)
    apply(result)
  }

  const execute = async () => {
    if (busy) return
    setBusy(true); setError(null)
    const result = await api.executePlan(sessionId, turnNumber)
    setBusy(false)
    apply(result)
  }

  if (plan.stage === 'generating') {
    return (
      <div className="mc-plan mc-plan-generating" role="status" aria-live="polite">
        <div className="mc-plan-top">
          <span className="mc-plan-icon"><span className="mc-plan-dot" /></span>
          <span className="mc-plan-lead">{t('plan.generating')}</span>
        </div>
        <div className="mc-plan-note">{t('plan.generatingHint')}</div>
      </div>
    )
  }

  if (plan.stage === 'ready') {
    return (
      <div className="mc-plan mc-plan-ready" role="status">
        <div className="mc-plan-top">
          <span className="mc-plan-icon"><CheckIcon size={18} /></span>
          <span className="mc-plan-path-text"><strong>{t('plan.readyLead')}</strong> {plan.path}</span>
          <div className="mc-plan-actions">
            <button type="button" className="mc-btn mc-btn-primary" disabled={busy} onClick={execute}>{t('plan.yes')}</button>
            <button type="button" className="mc-btn" disabled={busy} onClick={dismiss}>{t('plan.close')}</button>
          </div>
        </div>
        <div className="mc-plan-lead">{t('plan.executePrompt')}</div>
        {error !== null && <div className="mc-plan-error-text" role="status">{error}</div>}
      </div>
    )
  }

  if (plan.stage === 'error') {
    return (
      <div className="mc-plan mc-plan-error" role="status">
        <div className="mc-plan-top">
          <span className="mc-plan-icon" style={{ color: 'var(--dsw-alias-state-error-primary)' }}><CloseIcon size={17} /></span>
          <span className="mc-plan-error-text">{t('plan.errorLead')}{plan.error || ''}</span>
          <div className="mc-plan-actions">
            <button type="button" className="mc-btn mc-btn-primary" disabled={busy} onClick={generate}>{t('plan.retry')}</button>
            <button type="button" className="mc-btn" disabled={busy} onClick={dismiss}>{t('plan.close')}</button>
          </div>
        </div>
        <div className="mc-plan-top">
          <input className={`mc-plan-path${error !== null ? ' mc-invalid' : ''}`} aria-label={t('plan.pathAria')} value={path}
            onChange={event => { setPath(event.target.value); setError(null) }} placeholder={state?.defaultPlanDir ?? ''} />
        </div>
        {error !== null && <div className="mc-plan-error-text" role="status">{error}</div>}
      </div>
    )
  }

  return (
    <div className="mc-plan" role="status">
      <div className="mc-plan-top">
        <span className="mc-plan-icon"><PlanIcon size={18} /></span>
        <span className="mc-plan-lead">{t('plan.promptLead')}</span>
        <input className={`mc-plan-path${error !== null ? ' mc-invalid' : ''}`} aria-label={t('plan.pathAria')} value={path}
          onChange={event => { setPath(event.target.value); setError(null) }} placeholder={state?.defaultPlanDir ?? ''} />
        <div className="mc-plan-actions">
          <button type="button" className="mc-btn mc-btn-primary" disabled={busy} onClick={generate}>{t('plan.yes')}</button>
          <button type="button" className="mc-btn" disabled={busy} onClick={dismiss}>{t('plan.close')}</button>
        </div>
      </div>
      {error !== null && <div className="mc-plan-error-text" role="status">{error}</div>}
    </div>
  )
}
