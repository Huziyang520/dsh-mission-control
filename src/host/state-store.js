/** Tiny JSON store for the per-Session task rhythm, inbox, Plan state and UI presets. */
import fs from 'node:fs'
import path from 'node:path'

const defaultPreferences = () => ({ draft: null, presets: [], inboxExpanded: false, dockExpanded: false })
const EMPTY = () => ({ version: 1, sessions: {}, preferences: defaultPreferences() })

export function createStateStore(directory) {
  const file = path.join(directory, 'state.json')
  let data = EMPTY()
  let closed = false

  function load() {
    try {
      const parsed = JSON.parse(fs.readFileSync(file, 'utf8'))
      if (parsed && typeof parsed === 'object' && parsed.sessions && typeof parsed.sessions === 'object') {
        data = {
          version: 1,
          sessions: parsed.sessions,
          preferences: { ...defaultPreferences(), ...(parsed.preferences && typeof parsed.preferences === 'object' ? parsed.preferences : {}) },
        }
      } else {
        data = EMPTY()
      }
    } catch (error) {
      if (error?.code !== 'ENOENT') data = EMPTY()
    }
    return data
  }

  function save() {
    if (closed) return
    try {
      fs.mkdirSync(directory, { recursive: true })
      const temporary = `${file}.${process.pid}.tmp`
      fs.writeFileSync(temporary, JSON.stringify(data), 'utf8')
      fs.renameSync(temporary, file)
    } catch {
      // State persistence failure must not take down a live turn. The in-memory
      // copy remains authoritative for this process; the UI route still answers.
    }
  }

  function forSession(sessionId, create = true) {
    let entry = data.sessions[sessionId]
    if (entry === undefined && create) {
      entry = { task: null, inbox: [], plans: [], pendingPlan: null, prePlanPreset: null }
      data.sessions[sessionId] = entry
    }
    if (entry !== undefined) {
      if (!Array.isArray(entry.inbox)) entry.inbox = []
      if (entry.task === undefined) entry.task = null
      if (!Array.isArray(entry.plans)) entry.plans = []
      if (entry.pendingPlan === undefined) entry.pendingPlan = null
      if (entry.prePlanPreset === undefined) entry.prePlanPreset = null
    }
    return entry
  }

  function preferences() {
    if (!data.preferences) data.preferences = defaultPreferences()
    return data.preferences
  }

  function all() { return data }

  function close() { closed = true }

  return { load, save, forSession, preferences, all, close, file, directory }
}
