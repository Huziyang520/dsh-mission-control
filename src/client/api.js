/** Browser client for the Host routes. Every call resolves to {ok, ...}. */

const BASE = '/api/dsh-mission-control/'

function transportFailure(error) {
  if (error?.name === 'AbortError') return { ok: false, code: 'cancelled', message: 'cancelled' }
  return { ok: false, code: 'transport', message: String(error?.message ?? error) }
}

async function read(response) {
  let payload = null
  try { payload = await response.json() } catch { payload = null }
  if (payload && payload.ok === true) return { ok: true, value: payload.value ?? {} }
  if (payload && payload.ok === false) {
    return { ok: false, code: String(payload.code ?? 'error'), message: String(payload.message ?? `HTTP ${response.status}`) }
  }
  return { ok: false, code: 'http', message: `HTTP ${response.status}` }
}

async function request(method, path, body) {
  try {
    const init = { method, credentials: 'same-origin', headers: {} }
    if (body !== undefined) {
      init.headers['content-type'] = 'application/json'
      init.body = JSON.stringify(body)
    }
    return await read(await fetch(`${BASE}${path}`, init))
  } catch (error) {
    return transportFailure(error)
  }
}

export const api = {
  getPrefs: () => request('GET', 'prefs'),
  savePrefs: patch => request('POST', 'prefs', patch),
  state: sessionId => request('GET', `state?sessionId=${encodeURIComponent(sessionId)}`),
  mode: (sessionId, payload) => request('POST', 'mode', { sessionId, ...payload }),
  setTask: (sessionId, config) => request('POST', 'task', { sessionId, config }),
  stopTask: sessionId => request('POST', 'task/stop', { sessionId }),
  cancelTask: sessionId => request('POST', 'task/cancel', { sessionId }),
  toggleTask: (sessionId, enabled) => request('POST', 'task/toggle', { sessionId, enabled }),
  readInbox: sessionId => request('POST', 'inbox/read', { sessionId }),
  clearInbox: sessionId => request('POST', 'inbox/clear', { sessionId }),
  requestPlan: (sessionId, path, turn) => request('POST', 'plan/request', { sessionId, path, turn }),
  executePlan: (sessionId, turn) => request('POST', 'plan/execute', { sessionId, turn }),
  dismissPlan: (sessionId, turn) => request('POST', 'plan/dismiss', { sessionId, turn }),
}
