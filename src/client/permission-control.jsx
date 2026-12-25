import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { api } from './api.js'
import { applySnapshot, refreshState, useMissionState } from './store.js'
import {
  AnswerIcon, CheckIcon, ChevronIcon, CloseIcon, EditIcon, EyeIcon, PlanIcon, ShieldIcon, SparkIcon,
} from './icons.jsx'

const FULL = 'danger-full-access'
const AUTO = 'auto'
const CUSTOM = ['answer-only', 'plan-only']

function labelFor(value, name, t) {
  if (value === 'answer-only') return t('permission.answerOnly.name')
  if (value === 'plan-only') return t('permission.planOnly.name')
  if (value === 'read-only') return t('permission.readOnly.name')
  if (value === 'workspace-write') return t('permission.workspaceWrite.name')
  if (value === FULL) return t('permission.fullAccess.name')
  if (value === AUTO) return t('permission.auto.name')
  return name || value || ''
}

function descriptionFor(value, option, t) {
  if (value === 'answer-only') return t('permission.answerOnly.desc')
  if (value === 'plan-only') return t('permission.planOnly.desc')
  if (typeof option?.description === 'string' && option.description !== '') return option.description
  if (value === 'read-only') return t('permission.readOnly.desc')
  if (value === 'workspace-write') return t('permission.workspaceWrite.desc')
  if (value === FULL) return t('permission.fullAccess.desc')
  if (value === AUTO) return t('permission.auto.desc')
  return ''
}

function ItemIcon({ value }) {
  if (value === 'answer-only') return <AnswerIcon size={17} />
  if (value === 'plan-only') return <PlanIcon size={17} />
  if (value === 'read-only') return <EyeIcon size={17} />
  if (value === 'workspace-write') return <EditIcon size={17} />
  if (value === FULL) return <ShieldIcon size={17} />
  if (value === AUTO) return <SparkIcon size={17} />
  return <ShieldIcon size={17} />
}

export function PermissionControl({ ctx, sessionId, locked, useProjection, t }) {
  const selection = useProjection('permissions')
  const mission = useMissionState(sessionId)
  const mode = mission?.mode
  const customMode = mode === 'answer-only' || mode === 'plan-only' ? mode : null
  const [catalog, setCatalog] = useState(null)
  const [error, setError] = useState(null)
  const [open, setOpen] = useState(false)
  const [pos, setPos] = useState(null)
  const [busy, setBusy] = useState(null)
  const [confirmation, setConfirmation] = useState(null)
  const [acknowledged, setAcknowledged] = useState(false)
  const buttonRef = useRef(null)
  const menuRef = useRef(null)

  const loadCatalog = useCallback(() => {
    let cancelled = false
    try {
      Promise.resolve(ctx.remote.permissionPresets.catalog()).then((result) => {
        if (cancelled) return
        if (result?.ok) setCatalog(result.value)
        else setError(result?.error?.message ?? 'permission catalog unavailable')
      }).catch((reason) => { if (!cancelled) setError(String(reason?.message ?? reason)) })
    } catch (reason) {
      setError(String(reason?.message ?? reason))
    }
    return () => { cancelled = true }
  }, [ctx])

  useEffect(() => {
    const cancel = loadCatalog()
    let off
    try {
      if (typeof ctx.remote?.$on === 'function') off = ctx.remote.$on('permission-presets/catalog-changed', loadCatalog)
    } catch { /* optional event subscription */ }
    return () => { cancel() ; if (typeof off === 'function') off() }
  }, [ctx, loadCatalog])

  useEffect(() => {
    if (!open) return undefined
    const onPointer = (event) => {
      const target = event.target
      if (buttonRef.current?.contains(target) || menuRef.current?.contains(target)) return
      setOpen(false)
    }
    const onKey = (event) => { if (event.key === 'Escape') setOpen(false) }
    document.addEventListener('pointerdown', onPointer, true)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer, true)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  useLayoutEffect(() => {
    if (!open) return undefined
    const place = () => {
      const rect = buttonRef.current?.getBoundingClientRect()
      if (!rect) return
      const width = Math.min(340, window.innerWidth - 16)
      const left = Math.min(Math.max(8, rect.left), Math.max(8, window.innerWidth - width - 8))
      setPos({ left, bottom: Math.max(8, window.innerHeight - rect.top + 6), width })
    }
    place()
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => {
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
    }
  }, [open])

  const options = catalog?.options ?? []
  const currentValue = customMode ?? selection?.currentValue ?? 'custom'
  const currentOption = options.find(option => option.value === currentValue)
  const currentName = labelFor(currentValue, currentOption?.name ?? currentValue, t)

  if (selection === undefined && customMode === null) return null

  const pickCustom = async (value) => {
    if (busy) return
    setBusy(value)
    setError(null)
    const result = await api.mode(sessionId, { mode: value })
    setBusy(null)
    if (result.ok) {
      applySnapshot(sessionId, result.value)
      void refreshState(sessionId)
      setOpen(false)
    } else {
      setError(t('permission.error', { message: result.message }))
    }
  }

  const pickBuiltin = async (value, confirmed = false) => {
    if (busy) return
    setBusy(value)
    setError(null)
    const result = await api.mode(sessionId, confirmed ? { preset: value, confirmed: true } : { preset: value })
    setBusy(null)
    if (result.ok) {
      applySnapshot(sessionId, result.value)
      void refreshState(sessionId)
      setOpen(false)
    } else {
      setError(t('permission.error', { message: result.message }))
    }
  }

  const choose = (value) => {
    if (busy) return
    if (CUSTOM.includes(value)) { void pickCustom(value); return }
    if (!customMode && value === selection?.currentValue) { setOpen(false); return }
    if (value === FULL || value === AUTO) {
      setOpen(false)
      setAcknowledged(false)
      setConfirmation(value)
      return
    }
    void pickBuiltin(value)
  }

  const confirmCopy = confirmation === AUTO
    ? { title: t('permission.auto.confirmTitle'), description: t('permission.auto.confirmDescription') }
    : { title: t('permission.fullAccess.confirmTitle'), description: t('permission.fullAccess.confirmDescription') }

  const items = []
  for (const option of options) {
    if (!CUSTOM.includes(option.value) && option.value !== 'custom') items.push({ value: option.value, option })
  }
  for (const value of ['answer-only', 'plan-only']) {
    items.push({ value, custom: true })
  }

  const menu = open && pos && typeof document !== 'undefined' ? createPortal(
    <div ref={menuRef} className="mc-root mc-perm-menu" role="menu" aria-label={t('permission.label')}
      style={{ left: pos.left, bottom: pos.bottom, width: pos.width }}>
      {items.map((entry, index) => {
        const value = entry.value
        const option = entry.option
        const label = labelFor(value, option?.name ?? value, t)
        const desc = descriptionFor(value, option, t)
        const checked = currentValue === value
        const badge = value === AUTO ? t('permission.autoBadge') : undefined
        return (
          <div key={value}>
            <button type="button" role="menuitemradio" aria-checked={checked} data-custom={entry.custom ? 'true' : undefined}
              className="mc-perm-item" disabled={Boolean(busy) || locked} onClick={() => choose(value)}>
              <span className="mc-perm-item-icon"><ItemIcon value={value} /></span>
              <span className="mc-perm-item-body">
                <span className="mc-perm-item-title">
                  {label}
                  {badge !== undefined && <span className="mc-perm-badge">{badge}</span>}
                </span>
                {desc !== '' && <span className="mc-perm-item-desc">{desc}</span>}
              </span>
              {checked && <span className="mc-perm-check"><CheckIcon size={15} /></span>}
            </button>
            {entry.custom && index === options.filter(option => !CUSTOM.includes(option.value) && option.value !== 'custom').length && <div className="mc-perm-divider" />}
          </div>
        )
      })}
      {error !== null && <div className="mc-perm-error" role="status">{error}</div>}
    </div>, document.body) : null

  const modal = confirmation !== null && typeof document !== 'undefined' ? createPortal(
    <div className="mc-root mc-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setConfirmation(null) }}>
      <div className="mc-modal" role="dialog" aria-modal="true" aria-labelledby="mc-perm-confirm-title">
        <h3 id="mc-perm-confirm-title">{confirmCopy.title}</h3>
        <p>{confirmCopy.description}</p>
        <label className="mc-modal-check">
          <input type="checkbox" checked={acknowledged} onChange={event => setAcknowledged(event.target.checked)} />
          <span>{t('permission.confirm.ack')}</span>
        </label>
        <div className="mc-modal-actions">
          <button type="button" className="mc-btn" onClick={() => setConfirmation(null)}>{t('permission.confirm.cancel')}</button>
          <button type="button" className="mc-btn mc-btn-primary" disabled={!acknowledged || Boolean(busy)}
            onClick={() => { const value = confirmation; setConfirmation(null); void pickBuiltin(value, true) }}>
            {t('permission.confirm.enable')}
          </button>
        </div>
      </div>
    </div>, document.body) : null

  return (
    <>
      <button ref={buttonRef} type="button" className={`mc-root mc-perm-trigger${customMode ? ' mc-custom' : ''}`}
        aria-label={t('permission.triggerAria', { name: currentName })} aria-haspopup="menu" aria-expanded={open}
        title={currentOption?.description ?? undefined} disabled={locked || Boolean(busy)}
        onClick={() => { setError(null); setOpen(!open); if (!open) void loadCatalog() }}>
        <span className="mc-perm-trigger-icon"><ItemIcon value={currentValue} /></span>
        <span className="mc-perm-trigger-label">{currentName}</span>
        <span className={`mc-perm-chevron${open ? ' mc-open' : ''}`}><ChevronIcon size={14} /></span>
      </button>
      {menu}
      {modal}
    </>
  )
}
