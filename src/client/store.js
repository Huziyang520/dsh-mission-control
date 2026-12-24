/** Shared per-Session snapshots, polling and the current-Session focus store. */
import { useEffect, useState } from 'react'
import { api } from './api.js'

const snapshots = new Map()
const listeners = new Map()
const inflight = new Map()
const pollTimers = new Map()

function emit(sessionId) {
  const set = listeners.get(sessionId)
  if (!set) return
  const value = snapshots.get(sessionId) ?? null
  for (const listener of set) listener(value)
}

function setSnapshot(sessionId, value) {
  snapshots.set(sessionId, value)
  emit(sessionId)
}

export function getSnapshot(sessionId) {
  return snapshots.get(sessionId) ?? null
}

export function applySnapshot(sessionId, value) {
  if (value && typeof value === 'object') setSnapshot(sessionId, value)
}

export async function refreshState(sessionId) {
  if (!sessionId) return null
  if (inflight.has(sessionId)) return inflight.get(sessionId)
  const request = (async () => {
    const result = await api.state(sessionId)
    if (result.ok) setSnapshot(sessionId, result.value)
    return result
  })().finally(() => { inflight.delete(sessionId) })
  inflight.set(sessionId, request)
  return request
}

export function subscribeState(sessionId, callback) {
  let set = listeners.get(sessionId)
  if (!set) { set = new Set(); listeners.set(sessionId, set) }
  set.add(callback)
  callback(getSnapshot(sessionId))
  void refreshState(sessionId)
  if (!pollTimers.has(sessionId)) {
    pollTimers.set(sessionId, setInterval(() => { void refreshState(sessionId) }, 1500))
  }
  return () => {
    const current = listeners.get(sessionId)
    if (!current) return
    current.delete(callback)
    if (current.size === 0) {
      listeners.delete(sessionId)
      const timer = pollTimers.get(sessionId)
      if (timer !== undefined) clearInterval(timer)
      pollTimers.delete(sessionId)
    }
  }
}

export function useMissionState(sessionId) {
  const [value, setValue] = useState(() => getSnapshot(sessionId))
  useEffect(() => subscribeState(sessionId, setValue), [sessionId])
  return value
}

/* The composer dock mounts only for the visible Session; the frame-wide
   inbox overlay uses this tiny focus store instead of touching the DOM. */
let focusedSession = null
const focusListeners = new Set()
/** Pseudo Session used while a new conversation has not been given an id yet. */
export const NEW_CONVERSATION_SESSION = '__new_conversation__'

export function setFocusedSession(sessionId) {
  if (focusedSession === sessionId) return
  focusedSession = sessionId
  for (const listener of focusListeners) listener(focusedSession)
}

export function clearFocusedSession(sessionId) {
  if (focusedSession !== sessionId) return
  focusedSession = null
  for (const listener of focusListeners) listener(null)
}

export function subscribeFocusedSession(callback) {
  focusListeners.add(callback)
  callback(focusedSession)
  return () => focusListeners.delete(callback)
}

export function useFocusedSession() {
  const [value, setValue] = useState(focusedSession)
  useEffect(() => subscribeFocusedSession(setValue), [])
  return value
}

export function disposePolling() {
  for (const timer of pollTimers.values()) clearInterval(timer)
  pollTimers.clear()
  listeners.clear()
  snapshots.clear()
  inflight.clear()
}
