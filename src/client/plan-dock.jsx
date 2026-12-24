import { useEffect } from 'react'
import { PlanPrompt } from './plan-prompt.jsx'
import { clearFocusedSession, setFocusedSession, useMissionState } from './store.js'

/** Mounted per visible Session only to publish which session owns the corner dock. */
export function ComposerDock({ sessionId }) {
  useEffect(() => {
    setFocusedSession(sessionId)
    return () => clearFocusedSession(sessionId)
  }, [sessionId])
  return null
}

/** One independent Plan prompt directly below this assistant answer. */
export function PlanTurnTail({ sessionId, turn, t }) {
  const state = useMissionState(sessionId)
  const turnNumber = typeof turn === 'object' && turn !== null ? turn.turn : undefined
  if (!state || !Number.isInteger(turnNumber)) return null
  if (!(state.plans ?? []).some(plan => plan.turn === turnNumber)) return null
  return <PlanPrompt key={turnNumber} sessionId={sessionId} turnNumber={turnNumber} state={state} t={t} />
}
