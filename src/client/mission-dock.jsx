import { useCallback, useEffect, useRef, useState } from 'react'
import { TaskPanel } from './task-panel.jsx'
import { useFocusedSession, useMissionState } from './store.js'
import { patchPrefs, useMissionPrefs } from './prefs.js'
import { ChevronIcon, ClockIcon, MissionIcon } from './icons.jsx'

function useNow(interval = 1000) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), interval)
    return () => clearInterval(timer)
  }, [interval])
  return now
}

function spanText(ms) {
  const seconds = Math.max(0, Math.floor(Math.abs(ms) / 1000))
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = seconds % 60
  const pad = value => String(value).padStart(2, '0')
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`
}

function minuteLabel(minutes) {
  const value = Number(minutes)
  if (!Number.isFinite(value)) return ''
  if (value >= 60 && value % 60 === 0) return `${value / 60}h`
  return `${Number(value.toFixed(1))}m`
}

function clockTime(at) {
  try { return new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }
  catch { return '' }
}

function taskChips(task, t, now) {
  const chips = []
  const config = task?.config
  if (!config) return chips
  if (config.limit) {
    const value = config.limit.mode === 'duration' ? minuteLabel(config.limit.minutes) : clockTime(config.limit.at)
    chips.push({ key: 'limit', text: t('mc.chip.limit', { value }) })
  }
  if (config.reminders?.length) chips.push({ key: 'reminders', text: t('mc.chip.reminders', { count: config.reminders.length }) })
  if (config.end) {
    const value = config.end.mode === 'duration' ? minuteLabel(config.end.minutes) : clockTime(config.end.at)
    chips.push({ key: 'end', text: t('mc.chip.end', { value }) })
  }
  if (config.report) {
    const value = config.report.mode === 'interval'
      ? `${minuteLabel(config.report.firstMinutes)} / ${minuteLabel(config.report.everyMinutes)}`
      : minuteLabel(config.report.firstMinutes)
    chips.push({ key: 'report', text: t('mc.chip.report', { value }) })
  }
  if ((task.phase === 'running' || task.phase === 'paused') && task.deadlineAt != null) {
    const delta = task.deadlineAt - now
    chips.push({
      key: 'countdown',
      text: task.phase === 'paused'
        ? t('mc.chip.paused')
        : delta >= 0 ? t('mc.countdown.remaining', { time: spanText(delta) }) : t('mc.countdown.overdue', { time: spanText(delta) }),
      tone: delta < 0 ? 'error' : delta < 5 * 60_000 ? 'warn' : 'strong',
    })
  } else if ((task.phase === 'running' || task.phase === 'paused') && task.endAt != null) {
    const delta = task.endAt - now
    chips.push({ key: 'countdown', text: task.phase === 'paused' ? t('mc.chip.paused') : delta >= 0 ? t('mc.countdown.toEnd', { time: spanText(delta) }) : t('mc.countdown.overdue', { time: spanText(delta) }), tone: delta < 0 ? 'error' : 'strong' })
  }
  const next = task.nextEvents?.[0]
  if (task.phase === 'running' && next && chips.length < 4) {
    chips.push({ key: 'next', text: t('mc.chip.next', { time: clockTime(next.at) }) })
  }
  return chips
}

function MissionForSession({ sessionId, t }) {
  const state = useMissionState(sessionId)
  const prefs = useMissionPrefs()
  const now = useNow(1000)
  const [open, setOpen] = useState(false)
  const [anchorRect, setAnchorRect] = useState(null)
  const [autoCollapsed, setAutoCollapsed] = useState(false)
  const [dragPos, setDragPos] = useState(null)
  const dragRef = useRef(null)
  const lastDragPos = useRef(null)
  const close = useCallback(() => setOpen(false), [])

  useEffect(() => {
    if (dragPos === null && prefs?.cardPosition) setDragPos(prefs.cardPosition)
  }, [prefs?.cardPosition, dragPos])

  useEffect(() => {
    const check = () => setAutoCollapsed(window.innerWidth < 1180)
    check()
    window.addEventListener('resize', check)
    return () => window.removeEventListener('resize', check)
  }, [])

  const task = state?.task ?? null
  const phase = task?.phase ?? 'idle'
  const statusKey = task ? `mc.status.${phase}` : 'mc.status.idle'
  const chips = task ? taskChips(task, t, now) : []
  const statusDot = phase === 'running' || phase === 'armed' || phase === 'paused' || phase === 'ended' ? `mc-${phase}` : ''
  const toneClass = tone => tone === 'error' ? ' mc-chip-error' : tone === 'warn' ? ' mc-chip-warn' : tone === 'strong' ? ' mc-chip-strong' : ''
  const collapsed = autoCollapsed || prefs?.cardCollapsed === true
  const pos = dragPos ?? null
  const style = pos ? { left: pos.x, top: pos.y, bottom: 'auto' } : undefined

  const toggleCollapsed = () => {
    if (autoCollapsed) return
    void patchPrefs({ cardCollapsed: !(prefs?.cardCollapsed === true) })
  }

  const startDrag = (event) => {
    if (event.button !== 0 || autoCollapsed) return
    if (event.target && typeof event.target.closest === 'function' && event.target.closest('button')) return
    const card = event.currentTarget.closest('.mc-corner-card')
    if (!card) return
    const rect = card.getBoundingClientRect()
    dragRef.current = { dx: event.clientX - rect.left, dy: event.clientY - rect.top, w: rect.width, h: rect.height }
    lastDragPos.current = { x: rect.left, y: rect.top }
    try { event.currentTarget.setPointerCapture(event.pointerId) } catch { /* pointer capture unavailable */ }
    event.preventDefault()
  }

  const moveDrag = (event) => {
    if (!dragRef.current || autoCollapsed) return
    const { dx, dy, w, h } = dragRef.current
    const x = Math.min(Math.max(8, event.clientX - dx), Math.max(8, window.innerWidth - w - 8))
    const y = Math.min(Math.max(8, event.clientY - dy), Math.max(8, window.innerHeight - h - 8))
    lastDragPos.current = { x, y }
    setDragPos({ x, y })
  }

  const endDrag = (event) => {
    if (!dragRef.current) return
    dragRef.current = null
    try { event.currentTarget.releasePointerCapture(event.pointerId) } catch { /* unavailable */ }
    if (lastDragPos.current) void patchPrefs({ cardPosition: lastDragPos.current })
  }

  return (
    <div className="mc-root mc-corner">
      <div className={`mc-corner-card${collapsed ? ' mc-collapsed' : ''}`} style={style}>
        <div className="mc-corner-head" onPointerDown={startDrag} onPointerMove={moveDrag} onPointerUp={endDrag} onPointerCancel={endDrag}>
          <span className="mc-corner-grip" aria-hidden="true">⋮⋮</span>
          <span className="mc-brand-icon"><MissionIcon size={15} /></span>
          <span className="mc-corner-title">{t('mc.title')}</span>
          <span className={`mc-status-dot ${statusDot}`} aria-hidden="true" />
          <button type="button" className="mc-corner-toggle" aria-label={collapsed ? t('mc.expand') : t('mc.collapse')}
            aria-expanded={!collapsed} title={collapsed ? t('mc.expand') : t('mc.collapse')} onClick={toggleCollapsed}>
            <ChevronIcon size={13} />
          </button>
        </div>
        {!collapsed && (
          <div className="mc-corner-body">
            <div className="mc-corner-status">{t(statusKey)}</div>
            {chips.length > 0 && <div className="mc-corner-chips">{chips.map(chip => <span key={chip.key} className={`mc-chip${toneClass(chip.tone)}`}>{chip.text}</span>)}</div>}
            {task?.phase === 'running' && task.limitHit && <span className="mc-chip mc-chip-error">{t('mc.chip.limitHit')}</span>}
            <button type="button" className={`mc-trigger${open ? ' mc-open' : ''}`} aria-expanded={open}
              aria-label={t('mc.configure')} title={t('mc.configure')}
              onClick={event => {
                const rect = event.currentTarget.getBoundingClientRect()
                setAnchorRect({ left: rect.left, top: rect.top, width: rect.width })
                setOpen(value => !value)
              }}>
              <ClockIcon size={14} />
              <span className="mc-trigger-label">{t('mc.configure')}</span>
              <ChevronIcon size={12} />
            </button>
          </div>
        )}
        {collapsed && <div className="mc-corner-status mc-corner-collapsed-status">{t(statusKey)}</div>}
      </div>
      {open && <TaskPanel sessionId={sessionId} state={state} t={t} anchorRect={anchorRect} onClose={close} />}
    </div>
  )
}

/** Bottom-left corner entry in shell.overlay; follows the visible Session. */
export function MissionDock({ t }) {
  const sessionId = useFocusedSession()
  if (!sessionId) return null
  return <MissionForSession key={sessionId} sessionId={sessionId} t={t} />
}
