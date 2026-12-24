import { useCallback, useEffect, useState } from 'react'
import { TaskPanel } from './task-panel.jsx'
import { useFocusedSession, useMissionState } from './store.js'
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
  if (task.phase === 'running' && task.deadlineAt != null) {
    const delta = task.deadlineAt - now
    chips.push({
      key: 'countdown',
      text: delta >= 0 ? t('mc.countdown.remaining', { time: spanText(delta) }) : t('mc.countdown.overdue', { time: spanText(delta) }),
      tone: delta < 0 ? 'error' : delta < 5 * 60_000 ? 'warn' : 'strong',
    })
  } else if (task.phase === 'running' && task.endAt != null) {
    const delta = task.endAt - now
    chips.push({ key: 'countdown', text: delta >= 0 ? t('mc.countdown.toEnd', { time: spanText(delta) }) : t('mc.countdown.overdue', { time: spanText(delta) }), tone: delta < 0 ? 'error' : 'strong' })
  }
  const next = task.nextEvents?.[0]
  if (task.phase === 'running' && next && chips.length < 4) {
    chips.push({ key: 'next', text: t('mc.chip.next', { time: clockTime(next.at) }) })
  }
  return chips
}

function MissionForSession({ sessionId, t }) {
  const state = useMissionState(sessionId)
  const now = useNow(1000)
  const [open, setOpen] = useState(false)
  const [anchorRect, setAnchorRect] = useState(null)
  const close = useCallback(() => setOpen(false), [])

  const task = state?.task ?? null
  const phase = task?.phase ?? 'idle'
  const statusKey = task ? `mc.status.${phase}` : 'mc.status.idle'
  const chips = task ? taskChips(task, t, now) : []
  const statusDot = phase === 'running' || phase === 'armed' || phase === 'ended' ? `mc-${phase}` : ''
  const toneClass = tone => tone === 'error' ? ' mc-chip-error' : tone === 'warn' ? ' mc-chip-warn' : tone === 'strong' ? ' mc-chip-strong' : ''

  return (
    <div className="mc-root mc-corner">
      <div className="mc-bar mc-corner-pill">
        <span className="mc-brand"><span className="mc-brand-icon"><MissionIcon size={15} /></span>{t('mc.title')}</span>
        <span className={`mc-status-dot ${statusDot}`} aria-hidden="true" />
        <span className="mc-status-text">{t(statusKey)}</span>
        {chips.map(chip => (
          <span key={chip.key} className={`mc-chip${toneClass(chip.tone)}`}>{chip.text}</span>
        ))}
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
