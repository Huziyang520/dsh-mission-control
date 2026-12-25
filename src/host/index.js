/**
 * dsh-mission-control — Host half.
 *
 * Adds two collaboration modes on top of the existing permission selector,
 * enforces them with per-Agent tool guards + tool restrictions, keeps a
 * per-Session task rhythm (time limit, reminders, timed end, progress report),
 * and turns Plan-only answers into confirmed Markdown files via the UI's
 * buttons (never an agent question).
 */
import { randomUUID } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  buildSchedule,
  expandTemplate,
  feasibilityNotice,
  hasTaskRhythm,
  heuristicDifficulty,
  nextReportEvent,
  normalizeTaskConfig,
} from './task-config.js'
import {
  defaultPlanDirectory,
  extractPlanMarkdown,
  planExecuteMessage,
  planRequestMessage,
  resolvePlanTarget,
  writePlanFile,
} from './plan-path.js'
import { createStateStore } from './state-store.js'

export const name = 'dsh-mission-control'
export const inject = ['webServer', 'sessions', 'agents', 'tools', 'systemPrompt']

const moduleDir = path.dirname(fileURLToPath(import.meta.url))
const packageRoot = path.basename(moduleDir) === 'lib' ? path.dirname(moduleDir) : path.dirname(path.dirname(moduleDir))
const profileDirectory = () => process.env.DSH_PROFILE_DIR || path.join(os.homedir(), '.dsh', 'profiles', 'desktop')
/** State lives in the user's DSH profile, not inside the (replaceable) package directory. */
export const DEFAULT_STATE_DIRECTORY = path.join(profileDirectory(), 'mission-control')
const PACKAGE_STATE_DIRECTORY = path.join(packageRoot, '.state')

const ROUTE_PREFIX = '/api/dsh-mission-control/'
const CUSTOM_MODES = new Set(['answer-only', 'plan-only'])
/** Presets the built-in UI asks the user to acknowledge before enabling. */
const CONFIRMED_PRESETS = new Set(['danger-full-access', 'auto'])
const TOOL_NAME = 'mission_control_report'
const MAX_BODY_BYTES = 128 * 1024
const MAX_INBOX = 250
const MAX_TIMEOUT = 2_000_000_000
/** Pseudo Session for a new conversation whose real Session does not exist yet. */
const NEW_CONVERSATION_SESSION = '__new_conversation__'

/** Tools allowed while "优先Plan" is active: no edits, no shell, no subagents. */
const PLAN_TOOLS = new Set([
  'read', 'glob', 'grep', 'web_search', 'web_fetch', 'ask_user_question', 'skill', TOOL_NAME,
])
/** File-modifying tools still blocked while "优先回答" is active. Other tools stay usable. */
const ANSWER_BLOCKED_TOOLS = new Set(['write', 'edit', 'apply_patch'])
function isAnswerBlockedTool(name) {
  return ANSWER_BLOCKED_TOOLS.has(name)
}
const MODE_LABEL = { 'answer-only': '优先回答', 'plan-only': '优先Plan' }

const REPORT_STEER = [
  '[Mission Control 定时汇报]',
  '请现在调用 mission_control_report 工具，向对话收件箱写入本次汇报：当前进度、预计剩余任务总量、预计完成时间。',
  '写完立即继续原任务，不要等待用户回复，不要把汇报当成新任务。',
].join('\n')

const REPORT_FALLBACK_TEXT = '模型未调用汇报工具，下面是它返回的进度文字：'

function makeUserMessage(text, origin = null) {
  const source = origin === null ? { kind: 'user' } : { kind: 'user', origin }
  return { id: randomUUID(), role: 'user', content: [{ type: 'text', text }], source }
}

/** Plugin-authored user-role messages carry an origin marker so a restart
 *  (which empties the in-memory id set) never mistakes them for user prompts. */
function isPluginAuthored(data) {
  return data?.source?.origin === 'mission-control'
}

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function withTrailingSeparator(value) {
  const text = String(value ?? '')
  if (text === '') return text
  return /[\\/]$/.test(text) ? text : `${text}${path.sep}`
}

function localTime(ms) {
  try {
    return new Date(ms).toLocaleString('zh-CN', { hour12: false })
  } catch {
    return new Date(ms).toISOString()
  }
}

function textOfMessage(message) {
  if (!message || !Array.isArray(message.content)) return ''
  return message.content
    .filter(block => block && block.type === 'text' && typeof block.text === 'string')
    .map(block => block.text)
    .join('\n')
    .trim()
}

function modePrompt(mode) {
  if (mode === 'answer-only') {
    return [
      '## Mission Control 会话权限：优先回答',
      '- 以先前的对话作为主要依据，快速根据往期任务和用户的问题生成回答；不要主动继续任务。',
      '- 以回答为主：能不调用工具就不调用，不要主动执行命令；当前模式临时禁用了文件修改类工具（write / edit / apply_patch），其它工具照常可用。',
      '- 回答尽量精简，直接给结论；不要列出后续计划，也不要询问是否继续。',
      '- 以上限制只在当前会话处于「优先回答」时生效；这不是持续限制，切回普通权限后工具自动恢复，不影响后续对话。',
    ].join('\n')
  }
  if (mode === 'plan-only') {
    return [
      '## Mission Control 会话权限：优先Plan',
      '- 只读规划：当前模式临时禁用了修改类与执行类工具（只保留只读查询、提问、skill 与 mission_control_report），禁止修改任何文件，禁止执行命令。',
      '- 先澄清关键不确定项；需要用户拍板/决策的地方直接列出（若 ask_user_question 可用，可用它提问）。',
      '- 输出较短的方案摘要：目标、关键步骤、风险与待定项。不要执行。',
      '- 回答结束后，界面会自动显示「是否生成详细可执行 Plan」按钮；不要自行写文件，也不要在回答里描述按钮操作。',
      '- 以上限制只在当前会话处于「优先Plan」时生效；这不是持续限制，切回普通权限后工具自动恢复，不影响后续对话。',
    ].join('\n')
  }
  return ''
}

function reportEntry(args) {
  const progress = String(args?.progress ?? '').trim()
  const remaining = String(args?.remaining ?? '').trim()
  const eta = String(args?.eta ?? '').trim()
  const note = String(args?.note ?? '').trim()
  const lines = [`当前进度：${progress}`, `预计剩余任务总量：${remaining}`, `预计完成时间：${eta}`]
  if (note !== '') lines.push(`补充：${note}`)
  return {
    id: randomUUID(),
    kind: 'report',
    title: '进度汇报',
    text: lines.join('\n'),
    ts: Date.now(),
    read: false,
    meta: { progress, remaining, eta, note },
  }
}

/**
 * Install the Host half.
 * @param {object} ctx - owning Cordis context.
 * @param {{stateDirectory?: string}} [config] - optional state directory override.
 */
export function apply(ctx, config = {}) {
  const hasCustomStateDirectory = typeof config?.stateDirectory === 'string' && config.stateDirectory !== ''
  const stateDirectory = hasCustomStateDirectory
    ? config.stateDirectory
    : DEFAULT_STATE_DIRECTORY
  if (!hasCustomStateDirectory) {
    // 1.3.x stored state inside the replaceable package directory. Copy it to
    // the profile once; never delete unrelated files from the old location.
    const oldFile = path.join(PACKAGE_STATE_DIRECTORY, 'state.json')
    const newFile = path.join(stateDirectory, 'state.json')
    try {
      if (!fs.existsSync(newFile) && fs.existsSync(oldFile)) {
        fs.mkdirSync(stateDirectory, { recursive: true })
        fs.copyFileSync(oldFile, newFile)
      }
    } catch { /* migration is best-effort; a fresh store still works */ }
  }
  const store = createStateStore(stateDirectory, {
    onError: (error) => ctx.logger?.warn?.('dsh-mission-control: state persistence failed: %o', error),
  })
  store.load()

  /** Per-Session timer handles and transient runtime flags. Never serialized. */
  const runtimes = new Map()
  const agentRuntime = new Map()
  const modeCache = new Map()
  let disposed = false

  const runtimeOf = (sessionId) => {
    let runtime = runtimes.get(sessionId)
    if (runtime === undefined) {
      runtime = { timers: new Map(), questions: 0 }
      runtimes.set(sessionId, runtime)
    }
    return runtime
  }

  const getSession = (sessionId) => ctx.sessions.get(sessionId)
  const getAgent = (sessionId) => ctx.agents.get(sessionId)
  /** IDs of plugin-authored user-role messages (steer/followup prompts).
   *  They must never count as the user's message that starts a task rhythm. */
  const pluginMessageIds = new Set()
  const pluginMessage = (text) => {
    const message = makeUserMessage(text, 'mission-control')
    pluginMessageIds.add(message.id)
    if (pluginMessageIds.size > 500) pluginMessageIds.delete(pluginMessageIds.values().next().value)
    return message
  }
  const isHumanMessage = (message) => message?.source?.kind === 'user'
    && !isPluginAuthored(message) && !pluginMessageIds.has(message?.id)

  function readMode(session) {
    if (!session) return 'standard'
    if (session.id !== undefined && modeCache.has(session.id)) return modeCache.get(session.id)
    const events = session.snapshotEvents()
    for (let index = events.length - 1; index >= 0; index -= 1) {
      const event = events[index]
      if (event.type !== 'permission/preset') continue
      const mode = CUSTOM_MODES.has(event.data?.preset) ? event.data.preset : 'standard'
      if (session.id !== undefined) modeCache.set(session.id, mode)
      return mode
    }
    if (session.id !== undefined) modeCache.set(session.id, 'standard')
    return 'standard'
  }

  function cwdOf(session) {
    if (!session) return ''
    try {
      const fromService = ctx.get('workingDirectory')?.get?.(session)
      if (typeof fromService === 'string' && fromService !== '') return fromService
    } catch { /* optional service */ }
    return session?.header?.cwd ?? ''
  }

  function publicState(sessionId) {
    const session = getSession(sessionId)
    if (!session && sessionId !== NEW_CONVERSATION_SESSION) return null
    const entry = store.forSession(sessionId, false) ?? { task: null, inbox: [], plans: [], pendingPlan: null, prePlanPreset: null }
    const task = entry.task
    let publicTask = null
    if (task) {
      publicTask = {
        config: task.config,
        phase: task.phase,
        createdAt: task.createdAt ?? null,
        startedAt: task.startedAt ?? null,
        deadlineAt: task.deadlineAt ?? null,
        endAt: task.endAt ?? null,
        endedAt: task.endedAt ?? null,
        difficulty: task.difficulty ?? null,
        limitHit: task.limitHit === true,
        error: task.error ?? null,
        nextEvents: Array.isArray(task.events)
          ? task.events.filter(event => event.status === 'pending').sort((a, b) => a.at - b.at).slice(0, 12)
            .map(({ id, kind, at, label }) => ({ id, kind, at, label }))
          : [],
      }
    }
    const cwd = cwdOf(session)
    return {
      sessionId,
      now: Date.now(),
      mode: readMode(session),
      task: publicTask,
      inbox: Array.isArray(entry.inbox) ? entry.inbox : [],
      plans: Array.isArray(entry.plans) ? entry.plans : [],
      cwd,
      defaultPlanDir: withTrailingSeparator(defaultPlanDirectory(cwd)),
    }
  }

  function addInbox(sessionId, entry) {
    const data = store.forSession(sessionId)
    data.inbox.push(entry)
    if (data.inbox.length > MAX_INBOX) data.inbox.splice(0, data.inbox.length - MAX_INBOX)
    store.save()
    return entry
  }

  // ---------------------------------------------------------------------------
  // Task rhythm timers
  // ---------------------------------------------------------------------------

  function clearTimers(sessionId) {
    const runtime = runtimes.get(sessionId)
    if (!runtime) return
    for (const handle of runtime.timers.values()) clearTimeout(handle)
    runtime.timers.clear()
  }

  function scheduleTimer(sessionId, key, at, callback) {
    const runtime = runtimeOf(sessionId)
    const previous = runtime.timers.get(key)
    if (previous !== undefined) clearTimeout(previous)
    const wait = Math.max(0, at - Date.now())
    if (wait > MAX_TIMEOUT) {
      const handle = setTimeout(() => {
        runtime.timers.delete(key)
        if (!disposed) scheduleTimer(sessionId, key, at, callback)
      }, MAX_TIMEOUT)
      runtime.timers.set(key, handle)
      return
    }
    const handle = setTimeout(() => {
      runtime.timers.delete(key)
      if (!disposed) callback()
    }, wait)
    runtime.timers.set(key, handle)
  }

  function scheduleEvent(sessionId, event) {
    if (!event || event.status !== 'pending') return
    scheduleTimer(sessionId, `event:${event.id}`, event.at, () => fireEvent(sessionId, event.id))
  }

  function allPending(sessionId, status) {
    const entry = store.forSession(sessionId, false)
    if (!entry?.task || !Array.isArray(entry.task.events)) return
    for (const event of entry.task.events) {
      if (event.status === 'pending') event.status = status
    }
  }

  /** False once the transcript's last turn boundary is a `turn/end`. */
  function hasOpenTurn(session) {
    const events = session?.snapshotEvents?.()
    if (!Array.isArray(events)) return true
    for (let index = events.length - 1; index >= 0; index -= 1) {
      const type = events[index]?.type
      if (type === 'turn/end') return false
      if (type === 'turn/start') return true
    }
    return true
  }

  /** Last recorded permission/preset value, used to avoid duplicate markers. */
  function lastPermissionPreset(session) {
    const events = session?.snapshotEvents?.()
    if (!Array.isArray(events)) return null
    for (let index = events.length - 1; index >= 0; index -= 1) {
      const event = events[index]
      if (event.type === 'permission/preset') return typeof event.data?.preset === 'string' ? event.data.preset : null
    }
    return null
  }

  function sendSteer(sessionId, text) {
    const agent = getAgent(sessionId)
    if (!agent || agent.status !== 'running') return false
    const session = agent.session ?? getSession(sessionId)
    if (session && !hasOpenTurn(session)) return false
    try {
      agent.steer(pluginMessage(text))
      return true
    } catch (error) {
      ctx.logger?.warn?.('dsh-mission-control: steer failed: %o', error)
      return false
    }
  }

  function fireEvent(sessionId, eventId) {
    const entry = store.forSession(sessionId, false)
    const task = entry?.task
    if (!task) return
    const event = task.events?.find(candidate => candidate.id === eventId)
    if (!event || event.status !== 'pending') return

    if (task.phase !== 'running') {
      event.status = 'skipped'
      store.save()
      return
    }
    // The timer may be due in the same tick that the turn reaches `turn/end`.
    // Snapshot state is authoritative: once the last turn boundary is an end,
    // a late wake-up must not inject a report steer after the task is over.
    const liveSession = getSession(sessionId)
    if (liveSession && !hasOpenTurn(liveSession)) {
      event.status = 'skipped'
      store.save()
      return
    }
    const now = Date.now()
    const agent = getAgent(sessionId)

    if (event.kind === 'end') {
      event.status = 'fired'
      finishTask(sessionId, 'timed-end')
      try {
        if (agent && agent.status === 'running') agent.cancel({ kind: 'hook', reason: 'mission-control:auto-end' })
      } catch (error) {
        ctx.logger?.warn?.('dsh-mission-control: auto-end cancel failed: %o', error)
      }
      return
    }

    if (event.kind === 'limit') {
      event.status = 'fired'
      task.limitHit = true
      const elapsed = now - (task.startedAt ?? now)
      const text = `任务限时已到（已用时约 ${Math.max(1, Math.round(elapsed / 60000))} 分钟）。这是一条提醒、不是硬性约束：请向用户汇报已完成内容、未完成部分与建议，是否继续由用户决定。`
      sendSteer(sessionId, text)
      store.save()
      return
    }

    if (event.kind === 'reminder') {
      event.status = 'fired'
      const deadlineAt = task.deadlineAt ?? null
      const limitMs = deadlineAt === null ? 0 : deadlineAt - (task.startedAt ?? now)
      const text = expandTemplate(event.text, {
        remainingMs: deadlineAt === null ? 0 : deadlineAt - now,
        overMs: deadlineAt === null ? 0 : now - deadlineAt,
        elapsedMs: now - (task.startedAt ?? now),
        limitMs,
      })
      sendSteer(sessionId, text)
      store.save()
      return
    }

    if (event.kind === 'report') {
      event.status = 'fired'
      const sent = sendSteer(sessionId, REPORT_STEER)
      if (sent) {
        task.pendingReportAt = now
        task.pendingReportSince = now
      }
      const next = task.config?.report?.mode === 'interval'
        ? nextReportEvent(task.config, event.at, event.reportIndex ?? 0)
        : null
      if (next !== null && task.phase === 'running') {
        const added = { ...next, status: 'pending' }
        task.events.push(added)
        scheduleEvent(sessionId, added)
      }
      store.save()
      return
    }
  }

  function startTask(sessionId, at = Date.now()) {
    const session = getSession(sessionId)
    const entry = store.forSession(sessionId, false)
    const task = entry?.task
    if (!session || !task || task.phase !== 'armed') return
    const now = at
    const limitAt = task.config.limit === null ? null : (task.config.limit.mode === 'duration'
      ? now + task.config.limit.minutes * 60_000
      : task.config.limit.at)
    const endAt = task.config.end === null ? null : (task.config.end.mode === 'duration'
      ? now + task.config.end.minutes * 60_000
      : task.config.end.at)
    if ((limitAt !== null && limitAt <= now) || (endAt !== null && endAt <= now)) {
      task.phase = 'stopped'
      task.error = '截止时间已过，任务节奏未启动'
      store.save()
      return
    }
    const schedule = buildSchedule(task.config, now)
    task.phase = 'running'
    task.startedAt = now
    task.deadlineAt = schedule.limitAt
    task.endAt = schedule.endAt
    task.finishedAt = null
    task.endedAt = null
    task.error = null
    task.events = schedule.events.map(event => ({ ...event, status: 'pending' }))
    task.feasibilityChecked = false
    task.limitHit = false
    task.difficulty = null
    store.save()
    for (const event of task.events) scheduleEvent(sessionId, event)
  }

  /** End the current rhythm round without continuing any timer or report.
   *  The saved selection stays ready for the user's next genuine message. */
  function finishTask(sessionId, reason = 'completed') {
    const entry = store.forSession(sessionId, false)
    const task = entry?.task
    if (!task || (task.phase !== 'running' && task.phase !== 'paused' && task.phase !== 'armed')) return
    clearTimers(sessionId)
    allPending(sessionId, 'cancelled')
    // Manual cancel returns to ready; timed end is shown as ended; natural
    // completion and switch-off turn the rhythm off.
    task.phase = reason === 'manual-cancel' ? 'armed' : reason === 'timed-end' ? 'ended' : 'off'
    task.finishedAt = Date.now()
    resetTaskFields(task)
    if (reason === 'timed-end') task.endedAt = task.finishedAt
    task.finishReason = reason
    store.save()
  }

  function pauseTask(sessionId, reason = 'paused') {
    const entry = store.forSession(sessionId, false)
    const task = entry?.task
    if (!task || task.phase !== 'running') return
    task.phase = 'paused'
    task.pausedAt = Date.now()
    task.pauseReason = reason
    task.pendingReportAt = null
    clearTimers(sessionId)
    store.save()
  }

  function resumeTask(sessionId, reason = 'resumed') {
    const entry = store.forSession(sessionId, false)
    const task = entry?.task
    if (!task || task.phase !== 'paused') return
    if (task.pauseReason === 'question' && runtimeOf(sessionId).questions > 0) return
    const now = Date.now()
    const delta = Math.max(0, now - (task.pausedAt ?? now))
    task.startedAt = (task.startedAt ?? now) + delta
    if (task.deadlineAt != null) task.deadlineAt += delta
    if (task.endAt != null) task.endAt += delta
    for (const event of task.events ?? []) {
      if (event.status === 'pending') event.at += delta
    }
    task.phase = 'running'
    task.pausedAt = null
    task.pauseReason = null
    task.resumedAt = now
    task.resumeReason = reason
    store.save()
    for (const event of task.events ?? []) {
      if (event.status === 'pending') scheduleEvent(sessionId, event)
    }
  }

  function lastUserPrompt(session) {
    const events = session.snapshotEvents()
    for (let index = events.length - 1; index >= 0; index -= 1) {
      const event = events[index]
      if (event.type === 'user/message' && isHumanMessage(event.data)) {
        const text = textOfMessage(event.data)
        if (text !== '') return text
      }
    }
    return ''
  }

  function resetTaskFields(task) {
    task.startedAt = null
    task.deadlineAt = null
    task.endAt = null
    task.endedAt = null
    task.error = null
    task.difficulty = null
    task.feasibilityChecked = false
    task.limitHit = false
    task.pendingReportAt = null
    task.pendingReportSince = null
    task.pausedAt = null
    task.pauseReason = null
    for (const event of task.events ?? []) {
      if (event.status === 'pending') event.status = 'cancelled'
    }
  }

  function restoreArmedTimersOnLoad() {
    const all = store.all()
    let changed = false
    const now = Date.now()
    for (const [sessionId, entry] of Object.entries(all.sessions ?? {})) {
      if (entry?.pendingPlan) {
        // A generation interrupted by a process restart cannot be verified.
        entry.pendingPlan = null
        changed = true
      }
      if (Array.isArray(entry?.plans)) {
        for (const plan of entry.plans) {
          if (plan?.stage !== 'generating') continue
          plan.stage = 'error'
          plan.error = 'Plan 生成被中断（会话重启），未写入文件。请重试。'
          plan.updatedAt = Date.now()
          changed = true
        }
      }
      const task = entry?.task
      if (!task) continue
      if (task.phase === 'ended') {
        // A timed-end round stays ended; the user can flip the switch on to
        // arm it again. Do not silently revive it as armed on restart.
        continue
      }
      if (task.phase !== 'running') {
        if (task.pendingReportAt) { task.pendingReportAt = null; changed = true }
        continue
      }
      // During plugin startup the Session may not be loaded yet. Do not drop a
      // running task's absolute schedule: skip only overdue events (Agent not
      // running) and keep future ones armed by their stored absolute times.
      const session = sessionId === NEW_CONVERSATION_SESSION ? null : getSession(sessionId)
      const agent = sessionId === NEW_CONVERSATION_SESSION ? null : getAgent(sessionId)
      const open = Boolean(session && agent && agent.status === 'running' && hasOpenTurn(session))
      if (task.pendingReportAt) { task.pendingReportAt = null; changed = true }
      for (const event of task.events ?? []) {
        if (event.status !== 'pending') continue
        if (event.at <= now && !open) {
          event.status = 'skipped'
          changed = true
        }
      }
    }
    if (changed) store.save()
    // Re-arm timers for tasks that were still running: future events keep their
    // saved absolute times; overdue events only fire for a live open turn.
    for (const [sessionId, entry] of Object.entries(all.sessions ?? {})) {
      const task = entry?.task
      if (!task || task.phase !== 'running') continue
      for (const event of task.events ?? []) {
        if (event.status === 'pending') scheduleEvent(sessionId, event)
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Mode enforcement: scoped guards + hidden tools
  // ---------------------------------------------------------------------------

  function denialReason(mode, toolName) {
    const label = MODE_LABEL[mode] ?? '受限'
    if (mode === 'answer-only') {
      return `Mission Control：当前会话处于「${label}」模式，文件修改类工具 "${toolName}" 被禁用。请直接根据用户问题和此前对话回答。`
    }
    return `Mission Control：当前会话处于「${label}」模式，工具 "${toolName}" 被禁用。只可使用只读查询工具；请直接按当前模式回答。`
  }

  function blocksTool(mode, toolName) {
    if (mode === 'plan-only') return !PLAN_TOOLS.has(toolName)
    if (mode === 'answer-only') return isAnswerBlockedTool(toolName)
    return false
  }

  function detachRestriction(agentState) {
    if (agentState.disposeRestrict) {
      try { agentState.disposeRestrict() } catch { /* already disposed */ }
      agentState.disposeRestrict = null
    }
  }

  let scopeWrites = 0
  let scopeRefreshScheduled = false

  function refreshAgentScope(agent) {
    if (!agent) return
    const agentState = agentRuntime.get(agent)
    if (!agentState) return
    // restrict()/dispose() themselves emit tools/change; count these scoped
    // writes so the listener below never reacts to our own mask rebuild and
    // loops forever.
    scopeWrites += 1
    try {
      detachRestriction(agentState)
      const mode = readMode(agent.session)
      agentState.mode = mode
      if (mode !== 'standard') {
        // Recompute from the current inherited tool set. Agent preset switches
        // (recompose -> tools/change) and late MCP/plugin registrations can add
        // tools that were not present when the restriction was first built.
        const denied = ctx.tools.getAll(agent).map(tool => tool.name)
          .filter(toolName => blocksTool(mode, toolName) && toolName !== 'run_code')
        if (denied.length > 0) {
          agentState.disposeRestrict = agent.ctx.tools.restrict({ deny: denied })
        }
      }
    } catch (error) {
      ctx.logger?.warn?.('dsh-mission-control: restrict failed for %s: %o', agent.id, error)
    } finally {
      scopeWrites -= 1
    }
  }

  function refreshAllAgentScopes() {
    if (disposed) return
    for (const agent of agentRuntime.keys()) refreshAgentScope(agent)
  }

  function scheduleScopeRefresh() {
    if (disposed || scopeWrites > 0 || scopeRefreshScheduled) return
    scopeRefreshScheduled = true
    queueMicrotask(() => {
      scopeRefreshScheduled = false
      refreshAllAgentScopes()
    })
  }

  function attachAgent(agent) {
    if (agentRuntime.has(agent)) return
    const state = { mode: 'standard', disposeGuard: null, disposeRestrict: null }
    try {
      state.disposeGuard = agent.ctx.tools.guard((exec) => {
        const currentMode = readMode(exec.agent?.session ?? agent.session)
        if (!blocksTool(currentMode, exec.name)) return undefined
        return { reason: denialReason(currentMode, exec.name) }
      })
    } catch (error) {
      ctx.logger?.warn?.('dsh-mission-control: guard registration failed for %s: %o', agent.id, error)
    }
    agentRuntime.set(agent, state)
    refreshAgentScope(agent)
  }

  function detachAgent(agent) {
    const state = agentRuntime.get(agent)
    if (!state) return
    detachRestriction(state)
    if (state.disposeGuard) {
      try { state.disposeGuard() } catch { /* already disposed */ }
    }
    agentRuntime.delete(agent)
  }

  // ---------------------------------------------------------------------------
  // Plan hand-off
  // ---------------------------------------------------------------------------

  const MAX_PLAN_PROMPTS = 40

  function planList(entry) {
    if (!Array.isArray(entry.plans)) entry.plans = []
    return entry.plans
  }

  function findPlan(entry, turn) {
    return planList(entry).find(plan => plan.turn === turn)
  }

  function putPlan(entry, record) {
    const next = planList(entry).filter(plan => plan.turn !== record.turn)
    next.push(record)
    next.sort((left, right) => left.turn - right.turn)
    if (next.length > MAX_PLAN_PROMPTS) next.splice(0, next.length - MAX_PLAN_PROMPTS)
    entry.plans = next
    return record
  }

  /** Show one independent prompt under a completed Plan-only turn. */
  function promptPlan(session, turn) {
    if (typeof turn !== 'number') return
    const entry = store.forSession(session.id)
    if (findPlan(entry, turn)) return
    putPlan(entry, {
      turn,
      stage: 'prompt',
      targetInput: withTrailingSeparator(defaultPlanDirectory(cwdOf(session))),
      createdAt: Date.now(),
      updatedAt: Date.now(),
    })
    store.save()
  }

  /** The generation answer has arrived. Write it under plans/ and leave the
   *  "execute this Plan?" prompt under *this new reply's* turnTail. */
  function finishPlanGeneration(session, turn, pending, reason) {
    const entry = store.forSession(session.id)
    const dropGenerating = () => { entry.plans = planList(entry).filter(plan => plan.stage !== 'generating') }
    if (reason?.kind !== 'completed') {
      dropGenerating()
      putPlan(entry, { turn, stage: 'error', targetInput: pending.targetInput, error: 'Plan 生成被中断，未写入文件。请重试。', updatedAt: Date.now() })
      store.save()
      return
    }
    let raw = typeof pending.lastText === 'string' ? pending.lastText : ''
    if (raw === '') {
      const events = session.snapshotEvents()
      for (let index = events.length - 1; index >= 0; index -= 1) {
        const event = events[index]
        if (event.seq < (pending.baselineSeq ?? 0)) continue
        if (event.type !== 'assistant/message') continue
        const text = textOfMessage(event.data?.message)
        if (text !== '') { raw = text; break }
      }
    }
    const markdown = extractPlanMarkdown(raw)
    dropGenerating()
    if (markdown === '') {
      putPlan(entry, {
        turn, stage: 'error', targetInput: pending.targetInput, error: '模型没有返回可保存的 Plan 内容，请重试。', updatedAt: Date.now(),
      })
      store.save()
      return
    }
    const result = writePlanFile(pending.target, markdown)
    if (!result.ok) {
      putPlan(entry, {
        turn, stage: 'error', targetInput: pending.targetInput, error: result.message, updatedAt: Date.now(),
      })
      store.save()
      return
    }
    putPlan(entry, {
      turn,
      stage: 'ready',
      targetInput: pending.targetInput,
      path: result.path,
      title: markdown.split(/\r?\n/).find(line => /^#{1,6}\s+/.test(line))?.replace(/^#{1,6}\s+/, '').trim() ?? path.basename(result.path),
      createdAt: Date.now(),
      updatedAt: Date.now(),
    })
    store.save()
  }

  function pickRestorePreset(session, entry) {
    const permission = ctx.get('permissionPresets')
    if (!permission || typeof permission.catalog !== 'function') return null
    let options = []
    try { options = permission.catalog().options.map(option => option.value) } catch { return null }
    const preferred = entry.prePlanPreset
    if (typeof preferred === 'string' && preferred !== 'custom' && preferred !== 'read-only' && options.includes(preferred)) return preferred
    for (const candidate of ['workspace-write', 'danger-full-access', 'auto']) {
      if (options.includes(candidate)) return candidate
    }
    return options.find(value => value !== 'read-only' && value !== 'custom') ?? null
  }

  function switchToPreset(sessionId, preset) {
    const session = getSession(sessionId)
    const permission = ctx.get('permissionPresets')
    if (!session) return { ok: false, message: '找不到这个会话' }
    if (!permission) return { ok: false, message: '当前环境不支持权限预设' }
    try {
      permission.set(session, preset)
      // Make sure the last permission/preset marker describes the real selection
      // even when the built-in service considered the knob bundle unchanged.
      if (lastPermissionPreset(session) !== preset) session.append('permission/preset', { preset })
      modeCache.set(sessionId, CUSTOM_MODES.has(preset) ? preset : 'standard')
      return { ok: true }
    } catch (error) {
      return { ok: false, message: error?.message ?? String(error) }
    }
  }

  function switchToCustom(sessionId, mode) {
    const session = getSession(sessionId)
    if (!session) return { ok: false, message: '找不到这个会话' }
    const entry = store.forSession(sessionId)
    const previousMode = readMode(session)
    const permission = ctx.get('permissionPresets')
    if (mode === 'plan-only' && previousMode !== 'plan-only' && entry.prePlanPreset == null && permission) {
      try { entry.prePlanPreset = permission.current(session) } catch { entry.prePlanPreset = null }
    }
    if (permission && mode === 'plan-only') {
      try { permission.set(session, 'read-only') } catch { /* fall through to guard; hard restrictions still apply */ }
    }
    // Leaving Plan-only for Answer-only must undo the read-only preset that
    // Plan-only applied; Answer-only itself promises not to change the preset.
    if (permission && mode === 'answer-only' && previousMode === 'plan-only') {
      const target = pickRestorePreset(session, entry) ?? 'workspace-write'
      try { permission.set(session, target) } catch { /* keep built-in as is; guard still applies */ }
      entry.prePlanPreset = null
    }
    if (lastPermissionPreset(session) !== mode) session.append('permission/preset', { preset: mode })
    modeCache.set(sessionId, mode)
    if (mode === 'plan-only' && previousMode !== 'plan-only') {
      entry.plans = []
      entry.pendingPlan = null
    }
    if (mode === 'answer-only') {
      entry.plans = []
      entry.pendingPlan = null
    }
    store.save()
    return { ok: true }
  }

  // ---------------------------------------------------------------------------
  // Session / Agent events
  // ---------------------------------------------------------------------------

  ctx.on('agent/created', ({ agent }) => {
    attachAgent(agent)
  })
  ctx.on('agent/disposed', ({ agent }) => {
    detachAgent(agent)
  })
  // tools.restrict() itself emits tools/change; refreshingScopes prevents the
  // listener from reacting to our own mask rebuild. Other emissions (preset
  // recomposition, MCP/plugin tool registration) refresh every live Agent.
  ctx.on('tools/change', () => {
    if (scopeWrites > 0) return
    scheduleScopeRefresh()
  }, { global: true })
  for (const agent of ctx.agents.list()) attachAgent(agent)

  // While a blocking user question is open the clock is paused; answering,
  // timing out, or dismissing resumes from the exact remaining time.
  ctx.on('user-questions/request', async (request, next) => {
    const sessionId = request?.agent?.id
    if (sessionId) {
      runtimeOf(sessionId).questions += 1
      pauseTask(sessionId, 'question')
    }
    try {
      return await next()
    } finally {
      if (sessionId) {
        const runtime = runtimeOf(sessionId)
        runtime.questions = Math.max(0, runtime.questions - 1)
        if (runtime.questions === 0) {
          const task = store.forSession(sessionId, false)?.task
          if (task?.phase === 'paused' && task.pauseReason === 'question') resumeTask(sessionId, 'question')
        }
      }
    }
  })

  ctx.on('agent/pre-step', async ({ agent, messages }, next) => {
    const decision = await next()
    if (decision.kind === 'reject') return decision
    try {
      const entry = store.forSession(agent.id, false)
      const task = entry?.task
      if (!task || task.phase !== 'running' || task.feasibilityChecked) return decision
      task.feasibilityChecked = true
      const limitMinutes = task.deadlineAt === null ? null : Math.max(0, (task.deadlineAt - Date.now()) / 60_000)
      let prompt = ''
      if (Array.isArray(messages)) {
        for (let index = messages.length - 1; index >= 0; index -= 1) {
          const message = messages[index]
          if (isHumanMessage(message)) {
            const text = textOfMessage(message)
            if (text !== '') { prompt = text; break }
          }
        }
      }
      if (prompt === '') prompt = lastUserPrompt(agent.session)
      const difficulty = heuristicDifficulty(prompt, limitMinutes)
      task.difficulty = difficulty
      store.save()
      // The feasibility warning is rendered through the rhythm system prompt,
      // so it never masquerades as a user-authored chat message.
    } catch (error) {
      ctx.logger?.warn?.('dsh-mission-control: pre-step difficulty check failed: %o', error)
    }
    return decision
  })

  const permissionCommandRuns = new Map()

  ctx.on('session/event', (session, event) => {
    try {
      if (event.type === 'permission/preset') {
        const mode = CUSTOM_MODES.has(event.data?.preset) ? event.data.preset : 'standard'
        if (session.id !== undefined) modeCache.set(session.id, mode)
      }
      if (event.type === 'turn/start') {
        const entry = store.forSession(session.id, false)
        if (entry?.task?.phase === 'paused' && entry.task.pauseReason !== 'question') {
          resumeTask(session.id, 'turn-start')
        }
        if (entry?.pendingPlan && entry.pendingPlan.expectedTurn == null) {
          entry.pendingPlan.expectedTurn = event.data?.turn
          store.save()
        }
      } else if (event.type === 'user/message') {
        let entry = store.forSession(session.id, false)
        const data = event.data
        if (isHumanMessage(data)) {
          // A rhythm armed on a brand-new conversation follows its first turn
          // into the real Session once the composer gives that Session an id.
          const draft = store.forSession(NEW_CONVERSATION_SESSION, false)
          if (!entry?.task && draft?.task) {
            if (!entry) entry = store.forSession(session.id)
            if (!entry.task) {
              entry.task = draft.task
              draft.task = null
              store.save()
            }
          }
          if (entry?.task?.phase === 'armed') startTask(session.id, event.time ?? Date.now())
          else if (entry?.task?.phase === 'paused') resumeTask(session.id, 'next-message')
          const runningTask = entry?.task
          if (runningTask?.phase === 'running' && !runningTask.difficulty) {
            const limitMinutes = runningTask.deadlineAt === null ? null : Math.max(0, (runningTask.deadlineAt - (event.time ?? Date.now())) / 60_000)
            runningTask.difficulty = heuristicDifficulty(textOfMessage(data), limitMinutes)
            store.save()
          }
        }
      } else if (event.type === 'turn/end') {
        const entry = store.forSession(session.id)
        if (entry.pendingPlan) {
          const pending = entry.pendingPlan
          if (pending.expectedTurn == null || pending.expectedTurn === event.data?.turn) {
            entry.pendingPlan = null
            finishPlanGeneration(session, event.data?.turn, pending, event.data?.reason)
          }
        } else if (readMode(session) === 'plan-only') {
          promptPlan(session, event.data.turn)
        }
        const task = entry.task
        if (task && (task.phase === 'running' || task.phase === 'paused')) {
          const reason = event.data?.reason
          if (reason?.kind === 'completed') finishTask(session.id, 'completed')
          else if (reason?.reason?.kind === 'user') pauseTask(session.id, 'manual')
          else pauseTask(session.id, reason?.kind ?? 'paused')
        }
      } else if (event.type === 'assistant/message') {
        const entry = store.forSession(session.id, false)
        if (entry?.pendingPlan && (entry.pendingPlan.expectedTurn == null || entry.pendingPlan.expectedTurn === event.data?.turn)) {
          const pendingText = textOfMessage(event.data?.message)
          if (pendingText !== '') { entry.pendingPlan.lastText = pendingText; store.save() }
        }
        const task = entry?.task
        if (task?.pendingReportAt && event.time >= task.pendingReportAt) {
          const blocks = Array.isArray(event.data?.message?.content) ? event.data.message.content : []
          const callsTool = blocks.some(block => block && block.type === 'tool-call')
          const text = textOfMessage(event.data?.message)
          if (!callsTool && text !== '') {
            addInbox(session.id, {
              id: randomUUID(), kind: 'report', title: '进度汇报', text: `${REPORT_FALLBACK_TEXT}\n${text}`,
              ts: Date.now(), read: false, meta: { fallback: true },
            })
          }
          // Either the model called the report tool (inbox written by execute)
          // or it ignored the request and kept working. In both cases this
          // pending slot is settled; later unrelated text is never captured.
          task.pendingReportAt = null
          store.save()
        }
      } else if (event.type === 'tool/call' && event.data?.name === TOOL_NAME) {
        const entry = store.forSession(session.id, false)
        if (entry?.task) { entry.task.pendingReportAt = null; store.save() }
      } else if (event.type === 'permission/preset') {
        queueMicrotask(() => { try { refreshAgentScope(getAgent(session.id)) } catch { /* no live agent */ } })
      } else if (event.type === 'command/run' && event.data?.name === 'permission') {
        permissionCommandRuns.set(session.id, { commandId: event.data.commandId, args: event.data.args })
      } else if (event.type === 'command/done') {
        const run = permissionCommandRuns.get(session.id)
        if (run && run.commandId === event.data?.commandId) {
          permissionCommandRuns.delete(session.id)
          const arg = typeof run.args === 'string' ? run.args.trim() : ''
          if (event.data?.kind === 'success' && arg !== '' && !CUSTOM_MODES.has(arg)) {
            // The built-in /permission command may not append permission/preset
            // when the knob bundle is unchanged after a custom mode. Re-state
            // the real selection so the custom mode is left cleanly.
            queueMicrotask(() => {
              try {
                const entry = store.forSession(session.id)
                entry.plans = []
                entry.pendingPlan = null
                entry.prePlanPreset = null
                store.save()
                if (lastPermissionPreset(session) !== arg) session.append('permission/preset', { preset: arg })
                refreshAgentScope(getAgent(session.id))
              } catch { /* ignore */ }
            })
          }
        }
      }
    } catch (error) {
      ctx.logger?.warn?.('dsh-mission-control: session event handling failed: %o', error)
    }
  })

  // ---------------------------------------------------------------------------
  // Model-facing prompt policy + report tool
  // ---------------------------------------------------------------------------

  let sectionBase = 900
  try {
    const order = ctx.systemPrompt.getSectionOrder('PLAN_POLICY')
    if (typeof order === 'number' && Number.isFinite(order)) sectionBase = order + 20
  } catch { /* keep fallback */ }

  ctx.systemPrompt.section({
    name: 'mission-control:mode',
    order: sectionBase,
    text: (context) => {
      if (!context?.agent) return ''
      return modePrompt(readMode(context.agent.session))
    },
  })

  ctx.systemPrompt.section({
    name: 'mission-control:rhythm',
    order: sectionBase + 1,
    text: (context) => {
      if (!context?.agent) return ''
      const entry = store.forSession(context.agent.id, false)
      const task = entry?.task
      if (!task) return ''
      if (task.phase === 'armed') {
        return '## Mission Control 任务节奏\n任务节奏已就绪，将在下一条用户消息开始时计时。请按该节奏的限时/汇报安排工作。'
      }
      if (task.phase !== 'running') return ''
      const now = Date.now()
      const lines = ['## Mission Control 任务节奏']
      if (task.deadlineAt) {
        const remaining = task.deadlineAt - now
        lines.push(`- 当前任务限时截止：${localTime(task.deadlineAt)}（${remaining >= 0 ? `还剩约 ${Math.max(1, Math.round(remaining / 60000))} 分钟` : `已超时约 ${Math.max(1, Math.round(-remaining / 60000))} 分钟`}）。`)
        lines.push('- 先根据用户提示词快速判断工作量与难度。若明显无法在限时内完成，请在动手前立即提醒用户，并给出缩小范围、延长时间或先做最小可行部分的建议。')
        lines.push('- 限时只是提醒，不是硬性约束：不要为了赶时间牺牲质量或谎报完成；需要缩小范围或延长时间时直接向用户说明。')
      }
      if (task.difficulty) {
        lines.push(`- 提示词初判：预计约 ${Math.round(task.difficulty.estimateMinutes)} 分钟（${task.difficulty.level}）。最终以你对任务的理解为准。`)
      }
      if (task.difficulty?.likelyInfeasible && task.deadlineAt !== null) {
        const notice = feasibilityNotice(task.difficulty, Math.max(0, (task.deadlineAt - now) / 60_000))
        if (notice !== '') lines.push('', notice)
      }
      if (task.config?.report) {
        lines.push('- 收到 Mission Control 的定时汇报请求时，请调用 mission_control_report 工具写入收件箱，然后立即继续任务，不要等待用户回复。')
      }
      return lines.join('\n')
    },
  })

  ctx.tools.register({
    name: TOOL_NAME,
    host: 'independent',
    description: '把当前任务的进度简报写入 Mission Control 的对话收件箱（不打断任务）。收到 Mission Control 的定时汇报请求时调用；也可在用户要求汇报进度时调用。不要用它提问。',
    parameters: {
      type: 'object',
      properties: {
        progress: { type: 'string', description: '当前进度：已经完成的内容。' },
        remaining: { type: 'string', description: '预计剩余任务总量或剩余步骤。' },
        eta: { type: 'string', description: '预计完成时间或剩余耗时。' },
        note: { type: 'string', description: '可选补充。' },
      },
      required: ['progress', 'remaining', 'eta'],
      additionalProperties: false,
    },
    output: {
      schema: { type: 'object', properties: { ok: { type: 'boolean' } }, required: ['ok'] },
      render: () => [{ type: 'text', text: '已写入对话收件箱。请继续当前任务，无需等待用户回复。' }],
    },
    timeoutMs: 15_000,
    execute(args, exec) {
      if (!exec.agent) throw new Error('mission_control_report 需要一个 Agent 会话')
      if (typeof args?.progress !== 'string' || args.progress.trim() === ''
        || typeof args?.remaining !== 'string' || args.remaining.trim() === ''
        || typeof args?.eta !== 'string' || args.eta.trim() === '') {
        throw new Error('progress、remaining、eta 均为必填的非空字符串')
      }
      addInbox(exec.agent.id, reportEntry(args))
      return { ok: true }
    },
  })

  // ---------------------------------------------------------------------------
  // HTTP routes used by the Client (the web server keeps its normal admission)
  // ---------------------------------------------------------------------------

  function sendJson(res, status, payload) {
    res.statusCode = status
    res.setHeader('content-type', 'application/json; charset=utf-8')
    res.setHeader('cache-control', 'no-store')
    res.end(JSON.stringify(payload))
  }
  const success = (res, value) => sendJson(res, 200, { ok: true, value })
  const failure = (res, code, message, status = 400) => sendJson(res, status, { ok: false, code, message, details: {} })

  function readJsonBody(req) {
    return new Promise((resolve) => {
      let size = 0
      const chunks = []
      req.on('data', chunk => {
        size += chunk.length
        if (size > MAX_BODY_BYTES) { req.destroy(); resolve(null); return }
        chunks.push(chunk)
      })
      req.on('end', () => {
        if (size === 0) { resolve({}); return }
        try {
          const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'))
          resolve(isObject(parsed) ? parsed : null)
        } catch { resolve(null) }
      })
      req.on('error', () => resolve(null))
    })
  }

  const bodySession = (body) => typeof body?.sessionId === 'string' && body.sessionId !== '' ? body.sessionId : null

  const handlers = {
    prefs: async (req, res) => {
      const method = (req.method ?? 'GET').toUpperCase()
      if (method === 'GET') return success(res, store.preferences())
      if (method !== 'POST') return failure(res, 'method-not-allowed', 'method not allowed', 405)
      const body = await readJsonBody(req)
      if (body === null) return failure(res, 'bad-request', 'prefs body must be a JSON object')
      const prefs = store.preferences()
      if (Object.hasOwn(body, 'inboxExpanded') && typeof body.inboxExpanded === 'boolean') {
        prefs.inboxExpanded = body.inboxExpanded
      }
      for (const key of ['cardPosition', 'panelPosition']) {
        if (!Object.hasOwn(body, key)) continue
        if (body[key] === null) { prefs[key] = null; continue }
        if (isObject(body[key]) && Number.isFinite(body[key].x) && Number.isFinite(body[key].y)) {
          prefs[key] = { x: Math.round(body[key].x), y: Math.round(body[key].y) }
        }
      }
      if (Object.hasOwn(body, 'cardCollapsed') && typeof body.cardCollapsed === 'boolean') {
        prefs.cardCollapsed = body.cardCollapsed
      }
      if (Object.hasOwn(body, 'dockExpanded') && typeof body.dockExpanded === 'boolean') {
        prefs.dockExpanded = body.dockExpanded
      }
      if (Object.hasOwn(body, 'dockBottom')) {
        if (body.dockBottom === null) prefs.dockBottom = null
        else if (Number.isFinite(body.dockBottom)) prefs.dockBottom = Math.round(body.dockBottom)
      }
      if (Object.hasOwn(body, 'draft')) {
        if (body.draft === null) prefs.draft = null
        else if (isObject(body.draft) && JSON.stringify(body.draft).length <= 60_000) prefs.draft = body.draft
        else return failure(res, 'invalid-prefs', 'draft is too large or not an object')
      }
      if (Object.hasOwn(body, 'drafts')) {
        if (body.drafts === null) {
          prefs.drafts = {}
        } else if (!isObject(body.drafts)) {
          return failure(res, 'invalid-prefs', 'drafts must be an object')
        } else {
          // Merge per-session entries so saving one session's draft never
          // wipes another session's draft. `null` removes that entry.
          const merged = isObject(prefs.drafts) ? prefs.drafts : {}
          for (const [sid, draft] of Object.entries(body.drafts).slice(0, 100)) {
            if (typeof sid !== 'string' || sid === '') continue
            if (draft === null) { delete merged[sid]; continue }
            if (isObject(draft) && JSON.stringify(draft).length <= 60_000) merged[sid] = draft
          }
          prefs.drafts = merged
        }
      }
      if (Object.hasOwn(body, 'presets')) {
        if (!Array.isArray(body.presets)) return failure(res, 'invalid-prefs', 'presets must be an array')
        const clean = []
        for (const item of body.presets.slice(0, 30)) {
          if (!isObject(item) || !isObject(item.form)) continue
          const id = typeof item.id === 'string' ? item.id.slice(0, 80) : ''
          const name = typeof item.name === 'string' ? item.name.trim().slice(0, 60) : ''
          if (id === '' || name === '') continue
          const candidate = { id, name, form: item.form }
          if (JSON.stringify(candidate).length <= 60_000) clean.push(candidate)
        }
        prefs.presets = clean
      }
      store.save()
      success(res, prefs)
    },

    'GET state': async (req, res) => {
      const url = new URL(req.url ?? '/', 'http://local')
      const sessionId = url.searchParams.get('sessionId')
      if (!sessionId) return failure(res, 'bad-request', '缺少 sessionId')
      const state = publicState(sessionId)
      if (!state) return failure(res, 'session-not-found', '找不到这个会话', 404)
      success(res, state)
    },

    'POST mode': async (req, res) => {
      const body = await readJsonBody(req)
      const sessionId = bodySession(body)
      if (!sessionId || !getSession(sessionId)) return failure(res, 'session-not-found', '找不到这个会话', 404)
      if (typeof body.mode === 'string' && CUSTOM_MODES.has(body.mode)) {
        const result = switchToCustom(sessionId, body.mode)
        if (!result.ok) return failure(res, 'mode-switch-failed', result.message)
        refreshAgentScope(getAgent(sessionId))
        return success(res, publicState(sessionId))
      }
      if (typeof body.preset === 'string' && body.preset !== '') {
        if (CONFIRMED_PRESETS.has(body.preset) && body.confirmed !== true) {
          return failure(res, 'confirmation-required', '启用完全权限或自动审查前需要确认风险')
        }
        const result = switchToPreset(sessionId, body.preset)
        if (!result.ok) return failure(res, 'mode-switch-failed', result.message)
        const entry = store.forSession(sessionId)
        entry.plans = []
        entry.pendingPlan = null
        entry.prePlanPreset = null
        store.save()
        refreshAgentScope(getAgent(sessionId))
        return success(res, publicState(sessionId))
      }
      return failure(res, 'bad-request', 'mode 或 preset 无效')
    },

    'POST task': async (req, res) => {
      const body = await readJsonBody(req)
      const sessionId = bodySession(body)
      if (!sessionId || (sessionId !== NEW_CONVERSATION_SESSION && !getSession(sessionId))) return failure(res, 'session-not-found', '找不到这个会话', 404)
      const normalized = normalizeTaskConfig(body.config, Date.now())
      if (!normalized.ok) return failure(res, 'invalid-config', normalized.message)
      const entry = store.forSession(sessionId)
      clearTimers(sessionId)
      if (!hasTaskRhythm(normalized.config)) {
        entry.task = null
        store.save()
        return success(res, publicState(sessionId))
      }
      const now = Date.now()
      entry.task = {
        config: normalized.config,
        phase: 'armed',
        createdAt: now,
        startedAt: null,
        deadlineAt: null,
        endAt: null,
        events: [],
        difficulty: null,
        feasibilityChecked: false,
        limitHit: false,
        pendingReportAt: null,
      }
      // Applying while the Agent is already running starts timing immediately;
      // an idle Agent still waits for the next genuine user message.
      const liveAgent = sessionId === NEW_CONVERSATION_SESSION ? null : getAgent(sessionId)
      if (liveAgent && liveAgent.status === 'running') startTask(sessionId, now)
      store.save()
      success(res, publicState(sessionId))
    },

    'POST task/stop': async (req, res) => {
      const body = await readJsonBody(req)
      const sessionId = bodySession(body)
      if (!sessionId || (sessionId !== NEW_CONVERSATION_SESSION && !getSession(sessionId))) return failure(res, 'session-not-found', '找不到这个会话', 404)
      clearTimers(sessionId)
      const entry = store.forSession(sessionId)
      entry.task = null
      store.save()
      success(res, publicState(sessionId))
    },

    'POST task/cancel': async (req, res) => {
      const body = await readJsonBody(req)
      const sessionId = bodySession(body)
      if (!sessionId || !getSession(sessionId)) return failure(res, 'session-not-found', '找不到这个会话', 404)
      const entry = store.forSession(sessionId, false)
      const task = entry?.task
      if (!task || (task.phase !== 'running' && task.phase !== 'paused')) {
        return failure(res, 'no-active-task', '当前没有正在进行的任务', 409)
      }
      const agent = getAgent(sessionId)
      finishTask(sessionId, 'manual-cancel')
      try {
        if (agent && agent.status === 'running') agent.cancel({ kind: 'hook', reason: 'mission-control:manual-cancel' })
      } catch (error) {
        ctx.logger?.warn?.('dsh-mission-control: manual cancel failed: %o', error)
      }
      success(res, publicState(sessionId))
    },

    'POST task/toggle': async (req, res) => {
      const body = await readJsonBody(req)
      const sessionId = bodySession(body)
      if (!sessionId || (sessionId !== NEW_CONVERSATION_SESSION && !getSession(sessionId))) return failure(res, 'session-not-found', '找不到这个会话', 404)
      const entry = store.forSession(sessionId, false)
      const task = entry?.task
      if (!task?.config) return failure(res, 'no-task-config', '还没有可启用的任务节奏预设', 400)
      if (body.enabled === true) {
        if (task.phase === 'off' || task.phase === 'ended' || task.phase === 'stopped') {
          task.phase = 'armed'
          task.finishedAt = null
          task.finishReason = null
          task.error = null
          const liveAgent = sessionId === NEW_CONVERSATION_SESSION ? null : getAgent(sessionId)
          if (liveAgent && liveAgent.status === 'running') startTask(sessionId)
          store.save()
        }
      } else if (body.enabled === false) {
        if (['running', 'paused', 'armed'].includes(task.phase)) finishTask(sessionId, 'switch-off')
      } else {
        return failure(res, 'bad-request', 'enabled 必须是布尔值')
      }
      success(res, publicState(sessionId))
    },

    'POST inbox/read': async (req, res) => {
      const body = await readJsonBody(req)
      const sessionId = bodySession(body)
      if (!sessionId || !getSession(sessionId)) return failure(res, 'session-not-found', '找不到这个会话', 404)
      const entry = store.forSession(sessionId)
      const ids = Array.isArray(body.ids) ? new Set(body.ids) : null
      for (const message of entry.inbox) {
        if (message && typeof message === 'object' && (ids === null || ids.has(message.id))) message.read = true
      }
      store.save()
      success(res, publicState(sessionId))
    },

    'POST inbox/clear': async (req, res) => {
      const body = await readJsonBody(req)
      const sessionId = bodySession(body)
      if (!sessionId || !getSession(sessionId)) return failure(res, 'session-not-found', '找不到这个会话', 404)
      const entry = store.forSession(sessionId)
      entry.inbox = []
      store.save()
      success(res, publicState(sessionId))
    },

    'POST plan/request': async (req, res) => {
      const body = await readJsonBody(req)
      const sessionId = bodySession(body)
      const session = sessionId ? getSession(sessionId) : null
      if (!session) return failure(res, 'session-not-found', '找不到这个会话', 404)
      if (readMode(session) !== 'plan-only') return failure(res, 'not-plan-mode', '只有「优先Plan」模式可以生成 Plan 文件')
      const agent = getAgent(sessionId)
      if (!agent) return failure(res, 'no-agent', '这个会话当前没有可用的 Agent')
      const turn = Number(body.turn)
      if (!Number.isInteger(turn)) return failure(res, 'bad-request', '缺少 Plan 所属的 turn')
      const entry = store.forSession(sessionId)
      const promptRecord = findPlan(entry, turn)
      if (!promptRecord) return failure(res, 'plan-stale', '这条 Plan 提示已失效，请根据最新回复重新操作')
      if (!['prompt', 'error'].includes(promptRecord.stage)) return failure(res, 'plan-not-prompt', '这条 Plan 提示已处理')
      const target = resolvePlanTarget(cwdOf(session), body.path)
      if (!target.ok) return failure(res, 'invalid-path', target.message)
      // Keep the old answer's row as "generating" so the user sees progress; it
      // is removed when the new answer's own ready/error row is written.
      putPlan(entry, {
        turn: promptRecord.turn,
        stage: 'generating',
        targetInput: target.target.input,
        createdAt: promptRecord.createdAt,
        updatedAt: Date.now(),
      })
      // The generation turn number is captured on the next `turn/start`, so
      // arbitrary turn numbering (forks, skipped numbers) cannot mis-match.
      entry.pendingPlan = { target: target.target, targetInput: target.target.input, baselineSeq: session.seq, expectedTurn: null, createdAt: Date.now() }
      store.save()
      try {
        agent.followup(pluginMessage(planRequestMessage()))
      } catch (error) {
        entry.pendingPlan = null
        putPlan(entry, { ...promptRecord, stage: 'error', error: `发送生成请求失败：${error?.message ?? error}` })
        store.save()
        return failure(res, 'send-failed', `发送生成请求失败：${error?.message ?? error}`, 500)
      }
      success(res, publicState(sessionId))
    },

    'POST plan/execute': async (req, res) => {
      const body = await readJsonBody(req)
      const sessionId = bodySession(body)
      const session = sessionId ? getSession(sessionId) : null
      if (!session) return failure(res, 'session-not-found', '找不到这个会话', 404)
      const turn = Number(body.turn)
      if (!Number.isInteger(turn)) return failure(res, 'bad-request', '缺少 Plan 所属的 turn')
      const entry = store.forSession(sessionId)
      const plan = findPlan(entry, turn)
      if (!plan || plan.stage !== 'ready' || typeof plan.path !== 'string') return failure(res, 'plan-not-ready', 'Plan 尚未生成完成')
      const preset = pickRestorePreset(session, entry)
      if (preset === null) return failure(res, 'no-preset', '找不到可用于执行的权限预设，请手动切换到工作区写入后再执行')
      const agent = getAgent(sessionId)
      if (!agent) return failure(res, 'no-agent', '这个会话当前没有可用的 Agent', 409)
      const switched = switchToPreset(sessionId, preset)
      if (!switched.ok) return failure(res, 'mode-switch-failed', switched.message)
      refreshAgentScope(agent)
      try {
        agent.followup(pluginMessage(planExecuteMessage(plan.path)))
      } catch (error) {
        // Keep the ready Plan and the original preset record so the user can retry.
        return failure(res, 'send-failed', `Plan 已就绪，但发送执行消息失败：${error?.message ?? error}`, 500)
      }
      entry.plans = planList(entry).filter(item => item.turn !== turn)
      entry.prePlanPreset = null
      store.save()
      success(res, publicState(sessionId))
    },

    'POST plan/dismiss': async (req, res) => {
      const body = await readJsonBody(req)
      const sessionId = bodySession(body)
      if (!sessionId || !getSession(sessionId)) return failure(res, 'session-not-found', '找不到这个会话', 404)
      const turn = Number(body.turn)
      if (!Number.isInteger(turn)) return failure(res, 'bad-request', '缺少 Plan 所属的 turn')
      const entry = store.forSession(sessionId)
      entry.plans = planList(entry).filter(plan => plan.turn !== turn)
      store.save()
      success(res, publicState(sessionId))
    },
  }

  for (const [key, handler] of Object.entries(handlers)) {
    const hasMethod = key.includes(' ')
    const [method, name] = hasMethod ? key.split(' ') : [null, key]
    ctx.effect(() => ctx.webServer.register({
      kind: 'exact',
      path: `${ROUTE_PREFIX}${name}`,
      handler: async (req, res) => {
        try {
          if (hasMethod && (req.method ?? 'GET').toUpperCase() !== method) return failure(res, 'method-not-allowed', 'method not allowed', 405)
          await handler(req, res)
        } catch (error) {
          ctx.logger?.warn?.('dsh-mission-control: route %s failed: %o', name, error)
          if (!res.headersSent) failure(res, 'internal', error?.message ?? String(error), 500)
        }
      },
    }), `dsh-mission-control: route ${name}`)
  }

  restoreArmedTimersOnLoad()

  ctx.effect(() => () => {
    disposed = true
    for (const [agent] of agentRuntime) detachAgent(agent)
    for (const sessionId of runtimes.keys()) clearTimers(sessionId)
    store.close()
  }, 'dsh-mission-control: teardown')

  ctx.logger?.info?.('dsh-mission-control: mission routes and guards registered')
}

export { ROUTE_PREFIX, TOOL_NAME }
