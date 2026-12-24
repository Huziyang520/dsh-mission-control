import { useEffect, useMemo, useState } from 'react'
import { api } from './api.js'
import { applySnapshot, useFocusedSession, useMissionState } from './store.js'
import { BellIcon, CloseIcon } from './icons.jsx'

const EXPANDED_KEY = 'dsh-mission-control:inbox-expanded'

function receivedTime(ts) {
  try { return new Date(ts).toLocaleString([], { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) }
  catch { return '' }
}

function InboxForSession({ sessionId, t }) {
  const state = useMissionState(sessionId)
  const [expanded, setExpanded] = useState(() => {
    try { return window.localStorage.getItem(EXPANDED_KEY) === '1' } catch { return false }
  })
  const inbox = state?.inbox ?? []
  const unread = inbox.filter(message => !message.read).length

  useEffect(() => {
    try { window.localStorage.setItem(EXPANDED_KEY, expanded ? '1' : '0') } catch { /* unavailable */ }
  }, [expanded])

  useEffect(() => {
    if (!expanded || unread === 0) return
    let alive = true
    api.readInbox(sessionId).then((result) => { if (alive && result.ok) applySnapshot(sessionId, result.value) }).catch(() => {})
    return () => { alive = false }
  }, [expanded, unread, sessionId])

  const ordered = useMemo(() => [...inbox].sort((left, right) => (right.ts ?? 0) - (left.ts ?? 0)), [inbox])

  if (inbox.length === 0) return null

  const clear = async () => {
    const result = await api.clearInbox(sessionId)
    if (result.ok) applySnapshot(sessionId, result.value)
  }

  if (!expanded) {
    return (
      <div className="mc-root mc-inbox">
        <button type="button" className="mc-inbox-pill" aria-label={`${t('inbox.title')} ${inbox.length}`} aria-expanded="false" onClick={() => setExpanded(true)}>
          <span className="mc-plan-icon"><BellIcon size={16} /></span>
          <span>{t('inbox.title')}</span>
          <span className="mc-inbox-count">{t('inbox.badge', { count: inbox.length })}</span>
          {unread > 0 && <span className="mc-inbox-unread">{t('inbox.unread', { count: unread })}</span>}
        </button>
      </div>
    )
  }

  return (
    <div className="mc-root mc-inbox">
      <div className="mc-inbox-panel" role="region" aria-label={t('inbox.title')}>
        <div className="mc-inbox-head">
          <span className="mc-inbox-title"><BellIcon size={15} />{t('inbox.title')}</span>
          <span className="mc-inbox-unread">{unread > 0 ? t('inbox.unread', { count: unread }) : ''}</span>
          <span className="mc-spacer" />
          <button type="button" className="mc-btn mc-btn-quiet mc-btn-icon" aria-label={t('inbox.collapse')} onClick={() => setExpanded(false)}><CloseIcon size={15} /></button>
        </div>
        <div className="mc-inbox-body">
          {ordered.map(message => (
            <article key={message.id} className={`mc-inbox-message${message.read ? '' : ' mc-unread'}`}>
              <div className="mc-inbox-meta">
                <span className="mc-inbox-tag">{message.meta?.fallback ? t('inbox.fallbackTag') : (message.title || t('inbox.reportTag'))}</span>
                <span className="mc-inbox-time">{receivedTime(message.ts)}</span>
              </div>
              <div className="mc-inbox-text">{message.text}</div>
            </article>
          ))}
        </div>
        <div className="mc-inbox-foot">
          <button type="button" className="mc-btn mc-btn-quiet" onClick={clear}>{t('inbox.clear')}</button>
        </div>
      </div>
    </div>
  )
}

export function InboxOverlay({ t }) {
  const sessionId = useFocusedSession()
  if (!sessionId) return null
  return <InboxForSession key={sessionId} sessionId={sessionId} t={t} />
}
