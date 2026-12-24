import { useEffect } from 'react'
import { PlanPrompt } from './plan-prompt.jsx'
import { clearFocusedSession, setFocusedSession, useMissionState } from './store.js'

/** Composer-dock bridge: owns the current-Session focus for the corner dock and
 *  shows the Plan confirmation strip only when a Plan prompt exists. */
export function ComposerDock({ sessionId, t }) {
  const state = useMissionState(sessionId)

  useEffect(() => {
    setFocusedSession(sessionId)
    return () => clearFocusedSession(sessionId)
  }, [sessionId])

  if (!state || !state.plan) return null
  return <PlanPrompt sessionId={sessionId} state={state} t={t} />
}
