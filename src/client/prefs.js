/** Tiny shared store for host-persisted UI preferences (draft, custom presets). */
import { useEffect, useState } from 'react'
import { api } from './api.js'

let cache = null
let pending = null
const listeners = new Set()

function emit() {
  for (const listener of listeners) listener(cache)
}

export function getPrefsCache() { return cache }

export function subscribePrefs(listener) {
  listeners.add(listener)
  listener(cache)
  return () => listeners.delete(listener)
}

export async function loadPrefs(force = false) {
  if (cache !== null && !force) return cache
  if (pending !== null) return pending
  pending = (async () => {
    const result = await api.getPrefs()
    if (result.ok) {
      cache = { draft: null, drafts: {}, presets: [], inboxExpanded: false, ...(result.value ?? {}) }
      emit()
    }
    return cache
  })().finally(() => { pending = null })
  return pending
}

export async function patchPrefs(patch) {
  const result = await api.savePrefs(patch)
  if (result.ok) {
    cache = { draft: null, drafts: {}, presets: [], inboxExpanded: false, ...(result.value ?? {}) }
    emit()
  }
  return result
}

export function useMissionPrefs() {
  const [value, setValue] = useState(cache)
  useEffect(() => {
    const unsubscribe = subscribePrefs(setValue)
    void loadPrefs()
    return unsubscribe
  }, [])
  return value
}
