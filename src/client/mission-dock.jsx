import { useCallback, useEffect, useRef, useState } from 'react'
import { TaskPanel } from './task-panel.jsx'
import { api } from './api.js'
import { applySnapshot, NEW_CONVERSATION_SESSION, useFocusedSession, useMissionState } from './store.js'
import { patchPrefs, useMissionPrefs } from './prefs.js'
import { ChevronIcon, ClockIcon, MissionIcon } from './icons.jsx'
import { PRESETS, formToConfig } from './task-form.js'
import { isDockDragEvent } from './dock-drag.js'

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

/**
 * The dock belongs to the Conversation column, never to the window corner and
 * never to the message column. Find the conversation root (the element that
 * carries the conversation phase) and pin the handle to its lower-left edge.
 * The field is the gap between the column edge and the centered transcript
 * column, so the collapsed handle can sit outside selectable message text.
 */
function readDockAnchor() {
  if (typeof document === 'undefined' || typeof window === 'undefined') return null
  const flow = document.querySelector('[data-chat-flow]')
  let root = flow && typeof flow.closest === 'function' ? flow.closest('[data-phase]') : null
  if (!root) {
    const header = document.querySelector('[data-slot="conversation.header"]')
    root = header && typeof header.closest === 'function' ? header.closest('[data-phase]') : null
  }
  if (!root) root = document.querySelector('[data-phase="active"], [data-phase="hero"], [data-phase="settling"]')
  if (!root || typeof root.getBoundingClientRect !== 'function') return null
  const rect = root.getBoundingClientRect()
  if (rect.width <= 0 || rect.height <= 0) return null
  const flowRect = flow && typeof flow.getBoundingClientRect === 'function' ? flow.getBoundingClientRect() : null
  const gutter = flowRect && flowRect.width > 0 ? Math.max(0, Math.floor(flowRect.left - rect.left)) : 0
  return {
    left: Math.round(rect.left),
    bottom: Math.round(Math.max(0, window.innerHeight - rect.bottom)),
    gutter,
  }
}

function sameAnchor(a, b) {
  return a === b || (a !== null && b !== null && a.left === b.left && a.bottom === b.bottom && a.gutter === b.gutter)
}

function presetLabel(task, prefs, t) {
  if (!task?.config) return t('mc.preset.none')
  const matches = (form) => {
    try { const built = formToConfig(form); return built.ok && JSON.stringify(built.config) === JSON.stringify(task.config) }
    catch { return false }
  }
  for (const preset of PRESETS) if (matches(preset.form)) return t(preset.labelKey)
  for (const preset of prefs?.presets ?? []) if (preset?.name && matches(preset.form)) return preset.name
  return t('mc.preset.none')
}

function useDockAnchor(sessionId) {
  const [anchor, setAnchor] = useState(() => readDockAnchor())
  useEffect(() => {
    let observer = null
    let observed = null
    let timer = 0
    const update = () => {
      const next = readDockAnchor()
      setAnchor(previous => sameAnchor(previous, next) ? previous : next)
    }
    const attach = () => {
      const flow = document.querySelector('[data-chat-flow]')
      let root = flow && typeof flow.closest === 'function' ? flow.closest('[data-phase]') : null
      if (!root) {
        const header = document.querySelector('[data-slot="conversation.header"]')
        root = header && typeof header.closest === 'function' ? header.closest('[data-phase]') : null
      }
      if (root !== observed) {
        if (observer) observer.disconnect()
        observed = root
        if (typeof ResizeObserver !== 'undefined' && root) {
          observer = new ResizeObserver(update)
          observer.observe(root)
        }
      }
      update()
    }
    attach()
    timer = setInterval(attach, 500)
    window.addEventListener('resize', attach)
    return () => {
      clearInterval(timer)
      window.removeEventListener('resize', attach)
      if (observer) observer.disconnect()
    }
  }, [sessionId])
  return anchor
}

function MissionForSession({ sessionId, t }) {
  const state = useMissionState(sessionId)
  const prefs = useMissionPrefs()
  const now = useNow(1000)
  const anchor = useDockAnchor(sessionId)
  const [open, setOpen] = useState(false)
  const [anchorRect, setAnchorRect] = useState(null)
  const [canceling, setCanceling] = useState(false)
  const [cancelError, setCancelError] = useState(null)
  const [toggling, setToggling] = useState(false)
  const [toggleError, setToggleError] = useState(null)
  const [dragBottom, setDragBottom] = useState(null)
  const dragRef = useRef(null)
  const dragMoved = useRef(false)
  const lastDragBottom = useRef(null)
  const close = useCallback(() => setOpen(false), [])

  const task = state?.task ?? null
  const phase = task?.phase ?? 'idle'
  const statusKey = task ? `mc.status.${phase}` : 'mc.status.idle'
  const chips = task ? taskChips(task, t, now) : []
  const statusDot = ['running', 'armed', 'paused', 'ended', 'off'].includes(phase) ? `mc-${phase}` : ''
  const toneClass = tone => tone === 'error' ? ' mc-chip-error' : tone === 'warn' ? ' mc-chip-warn' : tone === 'strong' ? ' mc-chip-strong' : ''
  const expanded = prefs?.dockExpanded === true
  const active = task?.phase === 'running' || task?.phase === 'paused'
  const switchOn = phase === 'running' || phase === 'paused' || phase === 'armed'
  const canToggle = Boolean(task?.config)

  useEffect(() => {
    if (dragBottom === null && typeof prefs?.dockBottom === 'number') setDragBottom(prefs.dockBottom)
  }, [prefs?.dockBottom, dragBottom])

  const setExpanded = (next) => {
    if (!next) setOpen(false)
    void patchPrefs({ dockExpanded: next })
  }

  const cancelTask = async () => {
    if (canceling) return
    setCanceling(true)
    setCancelError(null)
    setToggleError(null)
    const result = await api.cancelTask(sessionId)
    setCanceling(false)
    if (result.ok) applySnapshot(sessionId, result.value)
    else setCancelError(result.message)
  }

  const toggleTask = async () => {
    if (toggling || !canToggle) return
    setToggling(true)
    setToggleError(null)
    const result = await api.toggleTask(sessionId, !switchOn)
    setToggling(false)
    if (result.ok) applySnapshot(sessionId, result.value)
    else setToggleError(result.message)
  }

  const startDockDrag = (event) => {
    if (event.button !== 0) return
    // Portaled UI (the configure dialog) bubbles React events through this
    // tree even though its DOM lives in document.body. Ignore it here, or a
    // pointerdown on an input would preventDefault() (input can't focus) and
    // setPointerCapture (the dock jumps along with every pointer move).
    if (!isDockDragEvent(event.currentTarget, event.target)) return
    const closest = selector => event.target && typeof event.target.closest === 'function' ? event.target.closest(selector) : null
    if (closest('.mc-switch')) return
    // A click on the expand button must stay a click: no pointer capture or
    // preventDefault, otherwise the browser suppresses the click and the dock
    // could only be dragged, never expanded again.
    if (closest('.mc-edge-open')) { dragMoved.current = false; return }
    if (closest('button')) return
    dragRef.current = { startY: event.clientY, startBottom: bottom }
    dragMoved.current = false
    try { event.currentTarget.setPointerCapture(event.pointerId) } catch { /* pointer capture unavailable */ }
    event.preventDefault()
  }

  const moveDockDrag = (event) => {
    const drag = dragRef.current
    if (!drag) return
    const delta = drag.startY - event.clientY
    if (Math.abs(delta) > 2) dragMoved.current = true
    if (!dragMoved.current) return
    const next = Math.min(Math.max(8, drag.startBottom + delta), Math.max(8, window.innerHeight - 60))
    lastDragBottom.current = next
    setDragBottom(next)
  }

  const endDockDrag = (event) => {
    if (!dragRef.current) return
    dragRef.current = null
    try { event.currentTarget.releasePointerCapture(event.pointerId) } catch { /* unavailable */ }
    if (dragMoved.current && lastDragBottom.current !== null) void patchPrefs({ dockBottom: lastDragBottom.current })
  }

  if (anchor === null) return null

  // A new-conversation hero has no transcript column yet, so its gutter is 0:
  // let the card use its full width there instead of clamping it to the gutter.
  const cardWidth = anchor.gutter > 0 ? Math.max(120, Math.min(236, anchor.gutter - 4)) : 236
  const bottom = dragBottom ?? anchor.bottom + 12
  const dockStyle = { left: anchor.left, bottom }
  const summary = `${t('mc.title')} · ${t(statusKey)}`
  const tip = `${summary} — ${t('mc.expand')}${chips[0] ? ` · ${chips[0].text}` : ''}`

  return (
    <div className="mc-root mc-corner" style={dockStyle}
      onPointerDown={startDockDrag} onPointerMove={moveDockDrag} onPointerUp={endDockDrag} onPointerCancel={endDockDrag}>
      {!expanded && (
        <div className="mc-edge-collapsed" data-phase={phase}>
          <button type="button" className="mc-edge-open"
            aria-label={`${t('mc.expand')} ${summary}`} aria-expanded={false} title={tip}
            onClick={() => { if (dragMoved.current) { dragMoved.current = false; return } setExpanded(true) }}>
            <span className="mc-edge-icon"><MissionIcon size={17} /></span>
            <span className={`mc-status-dot mc-edge-dot ${statusDot}`} aria-hidden="true" />
          </button>
          <button type="button" role="switch" aria-checked={switchOn} aria-label={t('mc.switch')} title={t('mc.switch')}
            className={`mc-switch${switchOn ? ' mc-on' : ''}`} disabled={!canToggle || toggling} onClick={toggleTask}>
            <span className="mc-switch-knob" />
          </button>
        </div>
      )}
      {expanded && (
        <section className="mc-edge-card" style={{ width: cardWidth }} aria-label={t('mc.title')}>
          <div className="mc-edge-head">
            <span className="mc-brand-icon"><MissionIcon size={15} /></span>
            <span className="mc-edge-title">{t('mc.title')}</span>
            <span className={`mc-status-dot ${statusDot}`} aria-hidden="true" />
            <button type="button" role="switch" aria-checked={switchOn} aria-label={t('mc.switch')} title={t('mc.switch')}
              className={`mc-switch${switchOn ? ' mc-on' : ''}`} disabled={!canToggle || toggling} onClick={toggleTask}>
              <span className="mc-switch-knob" />
            </button>
            <button type="button" className="mc-edge-collapse" aria-label={t('mc.collapse')} title={t('mc.collapse')}
              onClick={() => setExpanded(false)}>
              <span>{t('mc.collapse')}</span>
              <ChevronIcon size={12} className="mc-edge-chev" />
            </button>
          </div>
          <div className="mc-edge-body">
            <div className="mc-edge-status">{t(statusKey)}</div>
            <div className="mc-edge-preset" title={t('mc.preset.current', { name: presetLabel(task, prefs, t) })}>{t('mc.preset.current', { name: presetLabel(task, prefs, t) })}</div>
            {chips.length > 0 && <div className="mc-edge-chips">{chips.map(chip => <span key={chip.key} className={`mc-chip${toneClass(chip.tone)}`}>{chip.text}</span>)}</div>}
            {task?.phase === 'running' && task.limitHit && <span className="mc-chip mc-chip-error">{t('mc.chip.limitHit')}</span>}
            {active && (
              <button type="button" className="mc-edge-cancel" disabled={canceling} onClick={cancelTask}>
                {canceling ? t('mc.canceling') : t('mc.cancelTask')}
              </button>
            )}
            {cancelError !== null && <div className="mc-edge-error" role="status">{t('mc.cancelFailed', { message: cancelError })}</div>}
            {toggleError !== null && <div className="mc-edge-error" role="status">{t('mc.toggleFailed', { message: toggleError })}</div>}
            <button type="button" className={`mc-trigger mc-edge-configure${open ? ' mc-open' : ''}`} aria-expanded={open}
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
        </section>
      )}
      {open && <TaskPanel sessionId={sessionId} state={state} t={t} anchorRect={anchorRect} onClose={close} />}
    </div>
  )
}

/** Lower-left edge of the visible Conversation column; follows the active Session. */
export function MissionDock({ t }) {
  // A new conversation hero may not have a Session id yet: fall back to the
  // placeholder so its task rhythm entry is present before the first message.
  const sessionId = useFocusedSession() ?? NEW_CONVERSATION_SESSION
  return <MissionForSession key={sessionId} sessionId={sessionId} t={t} />
}
