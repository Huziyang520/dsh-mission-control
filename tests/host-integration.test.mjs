import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { Readable } from 'node:stream'
import { apply, DEFAULT_STATE_DIRECTORY, ROUTE_PREFIX, TOOL_NAME } from '../src/host/index.js'

const BASE_TOOLS = ['read', 'glob', 'grep', 'web_search', 'web_fetch', 'ask_user_question', 'skill', TOOL_NAME, 'pwsh', 'write', 'edit', 'apply_patch', 'subagent', 'run_code', 'todo_write']
const now = () => Date.now()
const defaultFormForTest = () => ({
  presetId: null,
  limit: { enabled: true, mode: 'duration', minutes: '60', at: '' },
  reminders: [],
  end: { enabled: false, mode: 'duration', minutes: '60', at: '' },
  report: { enabled: false, mode: 'once', firstMinutes: '45', everyMinutes: '30' },
})
function userMessage(text, id = 'u1') {
  return { id, role: 'user', source: { kind: 'user' }, content: [{ type: 'text', text }] }
}

class FakeSession {
  constructor(ctx, id, cwd) {
    this.ctx = ctx
    this.id = id
    this.header = { cwd }
    this.events = []
    this.seq = 0
  }
  snapshotEvents() { return this.events }
  append(type, data) {
    const event = { type, data, seq: this.seq + 1, time: Date.now() }
    this.seq += 1
    this.events.push(event)
    this.ctx.emit('session/event', this, event)
    return event
  }
}

class FakeAgent {
  constructor(ctx, id, session) {
    this.id = id
    this.session = session
    this.status = 'idle'
    this.followups = []
    this.steers = []
    this.cancels = []
    this.ctx = ctx
    const self = this
    this._guards = []
    this._restrictions = []
    this.ctx = {
      tools: {
        guard(fn) { self._guards.push(fn); return () => { self._guards = self._guards.filter(g => g !== fn) } },
        restrict(filter) {
          self._restrictions.push(filter)
          // DSH emits tools/change from restrict and its disposer; the plugin
          // must ignore its own mask writes without looping.
          ctx.emit('tools/change')
          return () => { self._restrictions = self._restrictions.filter(r => r !== filter); ctx.emit('tools/change') }
        },
      },
    }
  }
  followup(message) { this.followups.push(message); this.status = 'running' }
  steer(message) { this.steers.push(message) }
  cancel(cause) { this.cancels.push(cause); this.status = 'idle' }
  guardDenies(name) { return this._guards.some(fn => Boolean(fn({ name, agent: this }))) }
  allowedNames() { return this._restrictions.at(-1)?.allow ?? null }
  deniedNames() { return this._restrictions.at(-1)?.deny ?? null }
}

function createEnv(options = {}) {
  const dir = options.dir ?? fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-mc-int-'))
  const stateDirectory = path.join(dir, 'state')
  const cwd = path.join(dir, 'workspace')
  fs.mkdirSync(cwd, { recursive: true })
  const handlers = new Map()
  const routes = new Map()
  const effects = []
  const sessions = new Map()
  const agents = new Map()
  const tools = new Map()
  let activeTools = BASE_TOOLS
  const sections = []
  const logs = []

  const ctx = {
    logger: { info: (...args) => logs.push(args), warn: (...args) => logs.push(args) },
    on(name, cb) { const set = handlers.get(name) ?? new Set(); set.add(cb); handlers.set(name, set); return () => set.delete(cb) },
    emit(name, ...args) { for (const cb of handlers.get(name) ?? []) cb(...args) },
    effect(fn) { const dispose = fn(); if (typeof dispose === 'function') effects.push(dispose); return dispose },
    get(name) {
      if (name === 'workingDirectory') return { get: session => session.header.cwd }
      if (name === 'permissionPresets') return permission
      return undefined
    },
    sessions: { get: id => sessions.get(id) },
    agents: {
      get: id => agents.get(id),
      list: () => [...agents.values()],
    },
    tools: {
      register(tool) { tools.set(tool.name, tool); return () => tools.delete(tool.name) },
      getAll: () => activeTools.map(name => ({ name })),
    },
    systemPrompt: {
      getSectionOrder: () => 500,
      section: section => { sections.push(section); return () => {} },
    },
    webServer: {
      register(route) { routes.set(route.path, route.handler); return () => routes.delete(route.path) },
    },
  }

  let permissionValue = 'workspace-write'
  const permission = {
    current() { return permissionValue },
    set(session, name) { permissionValue = name; session.append('permission/preset', { preset: name }) },
    catalog: () => ({ options: ['read-only', 'workspace-write', 'danger-full-access', 'auto'].map(value => ({ value, name: value })) }),
  }

  function addSession(id = 's1') {
    const session = new FakeSession(ctx, id, cwd)
    sessions.set(id, session)
    return session
  }
  function addAgent(session) {
    const agent = new FakeAgent(ctx, session.id, session)
    agents.set(session.id, agent)
    ctx.emit('agent/created', { agent })
    return agent
  }

  async function call(method, name, body) {
    let settled
    const promise = new Promise(resolve => { settled = resolve })
    const res = {
      statusCode: 200,
      headersSent: false,
      setHeader(k, v) { this.headers[k] = v },
      headers: {},
      end(text) { this.headersSent = true; settled(JSON.parse(text)) },
    }
    const payload = body === undefined ? [] : [Buffer.from(JSON.stringify(body))]
    const req = Readable.from(payload)
    req.method = method
    req.url = `${ROUTE_PREFIX}${name}`
    const routeName = name.split('?')[0]
    const handler = routes.get(`${ROUTE_PREFIX}${routeName}`)
    assert.ok(handler, `route ${name} exists`)
    const returned = handler(req, res)
    await returned
    const value = await promise
    return value
  }

  const session = addSession()
  const agent = addAgent(session)
  if (options.beforeApply) options.beforeApply({ dir, cwd, stateDirectory })
  apply(ctx, { stateDirectory })
  const setTools = (names) => { activeTools = names }
  return { ctx, dir, cwd, session, agent, permission, call, tools, logs, effects, handlers, sections, setTools }
}

test('mode routes switch permission, guard and restrict tools', async () => {
  const env = createEnv()
  assert.equal(env.agent.guardDenies('write'), false)
  assert.equal(env.agent.allowedNames(), null)

  const answer = await env.call('POST', 'mode', { sessionId: 's1', mode: 'answer-only' })
  assert.equal(answer.ok, true)
  assert.equal(answer.value.mode, 'answer-only')
  assert.equal(env.permission.current(), 'workspace-write')
  assert.equal(env.agent.guardDenies('write'), true)
  assert.equal(env.agent.guardDenies('edit'), true)
  assert.equal(env.agent.guardDenies('apply_patch'), true)
  assert.equal(env.agent.guardDenies('pwsh'), false)
  assert.equal(env.agent.guardDenies('read'), false)
  const answerAllowed = env.agent.allowedNames()
  assert.equal(answerAllowed, null)
  const answerDenied = env.agent.deniedNames()
  assert.deepEqual([...answerDenied].sort(), ['apply_patch', 'edit', 'write'])
  // todo_write only updates the todo list; it must not be blocked (regex false positive).
  assert.equal(env.agent.guardDenies('todo_write'), false)
  assert.ok(!answerDenied.includes('todo_write'))

  const plan = await env.call('POST', 'mode', { sessionId: 's1', mode: 'plan-only' })
  assert.equal(plan.ok, true)
  assert.equal(plan.value.mode, 'plan-only')
  assert.equal(env.permission.current(), 'read-only')
  assert.equal(env.agent.guardDenies('pwsh'), true)
  assert.equal(env.agent.guardDenies('write'), true)
  assert.equal(env.agent.guardDenies('read'), false)
  const allowed = env.agent.allowedNames()
  assert.equal(allowed, null)
  const planDenied = env.agent.deniedNames()
  assert.ok(planDenied.includes('write'))
  assert.ok(planDenied.includes('pwsh'))
  assert.ok(planDenied.includes('todo_write'))
  assert.ok(!planDenied.includes('read'))
  assert.ok(!planDenied.includes('run_code'))

  const standard = await env.call('POST', 'mode', { sessionId: 's1', preset: 'workspace-write' })
  assert.equal(standard.ok, true)
  assert.equal(standard.value.mode, 'standard')
  assert.equal(env.agent.guardDenies('write'), false)
  assert.equal(env.agent.allowedNames(), null)
})

test('task rhythm schedules a reminder, scheduled report and auto-end', async () => {
  const env = createEnv()
  env.agent.status = 'running'
  const response = await env.call('POST', 'task', {
    sessionId: 's1',
    config: {
      limit: { mode: 'duration', minutes: 0.02 },
      reminders: [{ kind: 'after-start', minutes: 0.005, text: '还剩{remaining}，已用{elapsed}' }],
      end: { mode: 'duration', minutes: 0.03 },
      report: { mode: 'once', firstMinutes: 0.008 },
    },
  })
  assert.equal(response.ok, true)
  // Agent is already running: applying starts the round immediately.
  assert.equal(response.value.task.phase, 'running')
  assert.ok(response.value.task.startedAt > 0)
  assert.equal((await env.call('GET', 'state?sessionId=s1')).value.task.phase, 'running')
  await new Promise(resolve => setTimeout(resolve, 650))
  assert.ok(env.agent.steers.some(message => message.content[0].text.includes('还剩')))
  assert.ok(env.agent.steers.some(message => message.content[0].text.includes('mission_control_report')))
  await new Promise(resolve => setTimeout(resolve, 1400))
  assert.equal(env.agent.cancels.length, 1)
  assert.equal(env.agent.cancels[0].kind, 'hook')
  const state = await env.call('GET', 'state?sessionId=s1')
  assert.equal(state.value.task.phase, 'ended')
  assert.equal(state.value.task.nextEvents.length, 0)
})

test('mission_control_report writes to the inbox and can be cleared', async () => {
  const env = createEnv()
  const tool = env.tools.get(TOOL_NAME)
  assert.ok(tool)
  const result = await tool.execute({ progress: '做了一半', remaining: '剩 2 项', eta: '10 分钟' }, { agent: env.agent })
  assert.deepEqual(result, { ok: true })
  const state = await env.call('GET', 'state?sessionId=s1')
  assert.equal(state.value.inbox.length, 1)
  assert.match(state.value.inbox[0].text, /做了一半/)
  await env.call('POST', 'inbox/read', { sessionId: 's1' })
  const after = await env.call('GET', 'state?sessionId=s1')
  assert.equal(after.value.inbox[0].read, true)
  await env.call('POST', 'inbox/clear', { sessionId: 's1' })
  const empty = await env.call('GET', 'state?sessionId=s1')
  assert.equal(empty.value.inbox.length, 0)
})

test('the first pre-step records an infeasible difficulty and the rhythm prompt carries the warning', async () => {
  const env = createEnv()
  env.agent.status = 'running'
  await env.call('POST', 'task', {
    sessionId: 's1',
    config: { limit: { mode: 'duration', minutes: 2 }, reminders: [], end: null, report: null },
  })
  const prompt = '请对整个项目进行重构，实现全部新功能并修复所有问题。\n- 一\n- 二\n- 三\n- 四'
  env.session.append('user/message', userMessage(prompt, 'u1'))
  const listener = [...env.handlers.get('agent/pre-step')][0]
  const decision = await listener(
    { agent: env.agent, messages: [{ role: 'user', source: { kind: 'user' }, content: [{ type: 'text', text: prompt }] }] },
    async () => ({ kind: 'enter', messages: [] }),
  )
  assert.equal(decision.kind, 'enter')
  // The warning is delivered through the system prompt, never as a fake user message.
  assert.equal(decision.messages.length, 0)
  const state = await env.call('GET', 'state?sessionId=s1')
  assert.ok(state.value.task.difficulty.estimateMinutes > 2)
  assert.equal(state.value.task.difficulty.likelyInfeasible, true)
  const rhythmSection = env.sections.find(section => section.name === 'mission-control:rhythm')
  assert.ok(rhythmSection, 'rhythm prompt section is registered')
  assert.match(rhythmSection.text({ agent: env.agent }), /限时预警/)
  await env.call('POST', 'task/stop', { sessionId: 's1' })
})

test('task presets, draft and inbox preference persist in host state, and default state sits in the profile', async () => {
  const env = createEnv()
  const initial = await env.call('GET', 'prefs')
  assert.deepEqual(initial.value, { draft: null, drafts: {}, presets: [], inboxExpanded: false, dockExpanded: false })
  const preset = { id: 'custom:1', name: '我的慢节奏', form: defaultFormForTest() }
  const saved = await env.call('POST', 'prefs', { presets: [preset], draft: { ...preset.form }, drafts: { s1: { ...preset.form } }, inboxExpanded: true, dockExpanded: true })
  assert.equal(saved.ok, true)
  assert.equal(saved.value.presets[0].name, '我的慢节奏')
  assert.equal(saved.value.drafts.s1.limit.minutes, '60')
  assert.equal(saved.value.inboxExpanded, true)
  assert.equal(saved.value.dockExpanded, true)
  const again = await env.call('GET', 'prefs')
  assert.equal(again.value.presets[0].form.limit.minutes, '60')
  assert.equal(DEFAULT_STATE_DIRECTORY, path.join(process.env.DSH_PROFILE_DIR || path.join(os.homedir(), '.dsh', 'profiles', 'desktop'), 'mission-control'))
  assert.ok(!DEFAULT_STATE_DIRECTORY.includes('node_modules'))
})

test('task rhythm pauses for a user question and resumes; natural completion stops it', async () => {
  const env = createEnv()
  env.agent.status = 'running'
  await env.call('POST', 'task', {
    sessionId: 's1',
    config: { limit: { mode: 'duration', minutes: 1 }, reminders: [], end: null, report: null },
  })
  env.session.append('user/message', userMessage('开始任务', 'u1'))
  const before = (await env.call('GET', 'state?sessionId=s1')).value.task
  assert.equal(before.phase, 'running')
  const question = [...env.handlers.get('user-questions/request')][0]
  let release
  const pending = question({ agent: env.agent }, () => new Promise(resolve => { release = resolve }))
  await new Promise(resolve => setTimeout(resolve, 20))
  assert.equal((await env.call('GET', 'state?sessionId=s1')).value.task.phase, 'paused')
  await new Promise(resolve => setTimeout(resolve, 25))
  release({ answers: [] })
  await pending
  const resumed = (await env.call('GET', 'state?sessionId=s1')).value.task
  assert.equal(resumed.phase, 'running')
  assert.ok(resumed.deadlineAt > before.deadlineAt + 20)
  env.session.append('turn/end', { turn: 1, reason: { kind: 'completed' } })
  const ended = (await env.call('GET', 'state?sessionId=s1')).value.task
  assert.equal(ended.phase, 'off')
  assert.equal(ended.nextEvents.length, 0)
})

test('a new conversation can arm task rhythm before its real Session id exists, then adopts it on the first message', async () => {
  const env = createEnv()
  const armed = await env.call('POST', 'task', {
    sessionId: '__new_conversation__',
    config: { limit: { mode: 'duration', minutes: 1 } },
  })
  assert.equal(armed.ok, true)
  assert.equal(armed.value.task.phase, 'armed')
  env.session.append('user/message', userMessage('新对话的第一条消息', 'u-new'))
  const state = await env.call('GET', 'state?sessionId=s1')
  assert.equal(state.value.task.phase, 'running')
  const draft = await env.call('GET', 'state?sessionId=__new_conversation__')
  assert.equal(draft.value.task, null)
  await env.call('POST', 'task/stop', { sessionId: 's1' })
})

test('a report timer due after the last turn ended is skipped, not steered after completion', async () => {
  const env = createEnv()
  env.agent.status = 'running'
  await env.call('POST', 'task', {
    sessionId: 's1',
    config: { limit: { mode: 'duration', minutes: 1 }, report: { mode: 'once', firstMinutes: 0.001 } },
  })
  env.session.append('user/message', userMessage('开始任务', 'u1'))
  // The transcript has already reached turn/end while the timeout callback is still due.
  env.session.events.push({ type: 'turn/end', data: { turn: 1, reason: { kind: 'completed' } }, seq: env.session.seq + 1, time: Date.now() })
  await new Promise(resolve => setTimeout(resolve, 120))
  assert.equal(env.agent.steers.length, 0)
  assert.equal((await env.call('GET', 'state?sessionId=s1')).value.task.nextEvents.some(event => event.kind === 'report'), false)
  await env.call('POST', 'task/stop', { sessionId: 's1' })
})

test('manual cancel during a task finishes the round and cancels the running agent', async () => {
  const env = createEnv()
  env.agent.status = 'running'
  await env.call('POST', 'task', { sessionId: 's1', config: { limit: { mode: 'duration', minutes: 1 } } })
  env.session.append('user/message', userMessage('开始任务', 'u1'))
  const result = await env.call('POST', 'task/cancel', { sessionId: 's1' })
  assert.equal(result.ok, true)
  // Manual cancel returns the saved rhythm to ready, not off.
  assert.equal(result.value.task.phase, 'armed')
  assert.equal(env.agent.cancels.length, 1)
  assert.equal(env.agent.cancels[0].reason, 'mission-control:manual-cancel')
  env.session.append('turn/end', { turn: 1, reason: { kind: 'aborted', reason: { kind: 'user' } } })
  assert.equal((await env.call('GET', 'state?sessionId=s1')).value.task.phase, 'armed')
})

test('task switch turns an off rhythm back to armed and turning it off preserves the preset', async () => {
  const env = createEnv()
  env.agent.status = 'running'
  await env.call('POST', 'task', { sessionId: 's1', config: { limit: { mode: 'duration', minutes: 1 } } })
  env.session.append('user/message', userMessage('开始任务', 'u1'))
  env.session.append('turn/end', { turn: 1, reason: { kind: 'completed' } })
  assert.equal((await env.call('GET', 'state?sessionId=s1')).value.task.phase, 'off')
  assert.equal((await env.call('GET', 'state?sessionId=s1')).value.task.config.limit.minutes, 1)
  const on = await env.call('POST', 'task/toggle', { sessionId: 's1', enabled: true })
  // Agent still running: turning the switch back on starts a fresh round.
  assert.equal(on.value.task.phase, 'running')
  const off = await env.call('POST', 'task/toggle', { sessionId: 's1', enabled: false })
  assert.equal(off.value.task.phase, 'off')
  assert.equal(off.value.task.config.limit.minutes, 1)
})

test('Plan-only button flow writes a Markdown file and then restores a writable preset', async () => {
  const env = createEnv()
  const permission = await env.call('POST', 'mode', { sessionId: 's1', mode: 'plan-only' })
  assert.equal(permission.value.mode, 'plan-only')
  const planDir = path.join(env.cwd, 'plans')
  env.session.append('assistant/message', {
    turn: 1, step: 1, stream: [],
    message: { id: 'a1', role: 'assistant', source: { kind: 'model', provider: 'x', model: 'y' }, content: [{ type: 'text', text: '# 短摘要' }] },
  })
  env.session.append('turn/end', { turn: 1, reason: { kind: 'completed' } })
  let state = await env.call('GET', 'state?sessionId=s1')
  assert.equal(state.value.plans.length, 1)
  assert.equal(state.value.plans[0].turn, 1)
  assert.equal(state.value.plans[0].stage, 'prompt')

  const bad = await env.call('POST', 'plan/request', { sessionId: 's1', path: '::invalid::', turn: 1 })
  assert.equal(bad.ok, false)
  assert.match(bad.message, /路径无效/)
  assert.equal((await env.call('GET', 'state?sessionId=s1')).value.plans[0].stage, 'prompt')

  const request = await env.call('POST', 'plan/request', { sessionId: 's1', path: planDir, turn: 1 })
  assert.equal(request.ok, true)
  // Choosing yes keeps a visible "generating" row until the new answer arrives.
  assert.equal(request.value.plans.length, 1)
  assert.equal(request.value.plans[0].stage, 'generating')
  assert.equal(env.agent.followups.length, 1)
  assert.match(env.agent.followups[0].content[0].text, /详细/)

  env.session.append('turn/start', { turn: 2 })
  env.session.append('assistant/message', {
    turn: 2, step: 1, stream: [],
    message: { id: 'a2', role: 'assistant', source: { kind: 'model', provider: 'x', model: 'y' }, content: [{ type: 'text', text: '# 测试计划\n\n1. 第一步' }] },
  })
  env.session.append('turn/end', { turn: 2, reason: { kind: 'completed' } })
  state = await env.call('GET', 'state?sessionId=s1')
  assert.equal(state.value.plans.length, 1)
  assert.equal(state.value.plans[0].turn, 2)
  assert.equal(state.value.plans[0].stage, 'ready')
  assert.match(state.value.plans[0].path, /测试计划\.md$/)
  assert.equal(fs.readFileSync(state.value.plans[0].path, 'utf8'), '# 测试计划\n\n1. 第一步\n')

  const executed = await env.call('POST', 'plan/execute', { sessionId: 's1', turn: 2 })
  assert.equal(executed.ok, true)
  assert.equal(executed.value.mode, 'standard')
  assert.equal(executed.value.plans.length, 0)
  assert.equal(env.permission.current(), 'workspace-write')
  assert.equal(env.agent.guardDenies('write'), false)
  assert.ok(env.agent.followups.some(message => message.content[0].text.includes('测试计划')))
})

test('danger-full-access and auto require an explicit risk confirmation on the mode route', async () => {
  const env = createEnv()
  const denied = await env.call('POST', 'mode', { sessionId: 's1', preset: 'danger-full-access' })
  assert.equal(denied.ok, false)
  assert.equal(denied.code, 'confirmation-required')
  assert.equal(env.permission.current(), 'workspace-write')
  const autoDenied = await env.call('POST', 'mode', { sessionId: 's1', preset: 'auto' })
  assert.equal(autoDenied.ok, false)
  const accepted = await env.call('POST', 'mode', { sessionId: 's1', preset: 'danger-full-access', confirmed: true })
  assert.equal(accepted.ok, true)
  assert.equal(env.permission.current(), 'danger-full-access')
})

test('leaving plan-only for answer-only undoes the read-only preset but keeps the file guard', async () => {
  const env = createEnv()
  await env.call('POST', 'mode', { sessionId: 's1', mode: 'plan-only' })
  assert.equal(env.permission.current(), 'read-only')
  await env.call('POST', 'mode', { sessionId: 's1', mode: 'answer-only' })
  assert.equal(env.permission.current(), 'workspace-write')
  assert.equal(env.agent.guardDenies('write'), true)
  assert.equal(env.agent.guardDenies('pwsh'), false)
})

test('the new-conversation placeholder can toggle its armed rhythm', async () => {
  const env = createEnv()
  await env.call('POST', 'task', { sessionId: '__new_conversation__', config: { limit: { mode: 'duration', minutes: 1 } } })
  const off = await env.call('POST', 'task/toggle', { sessionId: '__new_conversation__', enabled: false })
  assert.equal(off.ok, true)
  assert.equal(off.value.task.phase, 'off')
  const on = await env.call('POST', 'task/toggle', { sessionId: '__new_conversation__', enabled: true })
  assert.equal(on.ok, true)
  assert.equal(on.value.task.phase, 'armed')
  await env.call('POST', 'task/stop', { sessionId: '__new_conversation__' })
})

test('per-session drafts merge instead of wiping other sessions', async () => {
  const env = createEnv()
  const first = await env.call('POST', 'prefs', { drafts: { s1: { limit: 1 }, s2: { limit: 2 } } })
  assert.equal(first.ok, true)
  assert.equal(first.value.drafts.s1.limit, 1)
  assert.equal(first.value.drafts.s2.limit, 2)
  const second = await env.call('POST', 'prefs', { drafts: { s2: null } })
  assert.equal(second.ok, true)
  assert.equal(second.value.drafts.s1.limit, 1)
  assert.equal(Object.hasOwn(second.value.drafts, 's2'), false)
})

test('a running task keeps its absolute schedule across a restart and skips overdue events', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-mc-int-'))
  const stateDirectory = path.join(dir, 'state')
  fs.mkdirSync(stateDirectory, { recursive: true })
  const now = Date.now()
  const saved = {
    version: 1,
    preferences: {},
    sessions: {
      s1: {
        task: {
          config: { limit: { mode: 'duration', minutes: 60 }, reminders: [], end: null, report: null },
          phase: 'running',
          startedAt: now - 1000,
          deadlineAt: now + 3_600_000,
          endAt: null,
          events: [
            { id: 'limit', kind: 'limit', at: now + 3_600_000, label: '限时到点提醒', status: 'pending' },
            { id: 'reminder:0', kind: 'reminder', at: now - 5000, label: '旧提醒', status: 'pending' },
          ],
        },
      },
    },
  }
  fs.writeFileSync(path.join(stateDirectory, 'state.json'), JSON.stringify(saved))
  const env = createEnv({ dir })
  const state = await env.call('GET', 'state?sessionId=s1')
  assert.equal(state.value.task.phase, 'running')
  assert.equal(state.value.task.deadlineAt, now + 3_600_000)
  assert.deepEqual(state.value.task.nextEvents.map(event => event.id), ['limit'])
  await env.call('POST', 'task/stop', { sessionId: 's1' })
})

test('tools/change rebuilds the mode deny list after an Agent preset adds tools', async () => {
  const env = createEnv()
  await env.call('POST', 'mode', { sessionId: 's1', mode: 'plan-only' })
  assert.ok(!env.agent.deniedNames().includes('mcp_new'))

  env.setTools([...BASE_TOOLS, 'mcp_new'])
  env.ctx.emit('tools/change')
  await Promise.resolve()
  await Promise.resolve()

  assert.ok(env.agent.deniedNames().includes('mcp_new'))
  assert.equal(env.agent.guardDenies('mcp_new'), true)
  assert.equal(env.agent.guardDenies('read'), false)

  await env.call('POST', 'mode', { sessionId: 's1', mode: 'answer-only' })
  assert.deepEqual([...env.agent.deniedNames()].sort(), ['apply_patch', 'edit', 'write'])
  assert.equal(env.agent.guardDenies('mcp_new'), false)

  await env.call('POST', 'mode', { sessionId: 's1', preset: 'workspace-write' })
  assert.equal(env.agent.deniedNames(), null)
  assert.equal(env.agent.guardDenies('write'), false)
})
