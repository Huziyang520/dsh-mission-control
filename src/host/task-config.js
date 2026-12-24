/**
 * Pure task-rhythm normalization, schedules, templates and the prompt-based
 * difficulty estimate. No Cordis or filesystem dependencies: every function
 * here is deterministic for a supplied `now`, which keeps it unit-testable.
 */

const MINUTE = 60_000
const MAX_DURATION_MINUTES = 7 * 24 * 60
const MAX_REMINDERS = 12
const MAX_REPORT_EVENTS = 500

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)
const isFiniteNumber = (value) => typeof value === 'number' && Number.isFinite(value)

/** Format a minute count for compact Chinese chips. */
export function formatMinutes(minutes) {
  const value = Number(minutes)
  if (!Number.isFinite(value)) return ''
  if (value >= 60) {
    const hours = Math.floor(value / 60)
    const rest = Math.round((value - hours * 60) * 10) / 10
    return rest === 0 ? `${hours} 小时` : `${hours} 小时 ${rest} 分钟`
  }
  return `${Number((Math.round(value * 10) / 10).toFixed(1))} 分钟`
}

/** Format a millisecond span for reminder templates. */
export function formatSpan(ms) {
  return formatMinutes(Math.max(0, Math.ceil(ms / MINUTE)))
}

/** Replace the documented reminder placeholders in one user-configured template. */
export function expandTemplate(template, timing = {}) {
  const remainingMs = Math.max(0, timing.remainingMs ?? 0)
  const overMs = Math.max(0, timing.overMs ?? 0)
  const elapsedMs = Math.max(0, timing.elapsedMs ?? 0)
  const limitMs = Math.max(0, timing.limitMs ?? 0)
  return String(template ?? '')
    .replaceAll('{remaining}', formatSpan(remainingMs))
    .replaceAll('{over}', formatSpan(overMs))
    .replaceAll('{elapsed}', formatSpan(elapsedMs))
    .replaceAll('{limit}', formatSpan(limitMs))
}

function normalizeTimeSpec(raw, label, now) {
  if (raw === null || raw === undefined) return { ok: true, value: null }
  if (!isObject(raw)) return { ok: false, message: `${label}配置格式无效` }
  const mode = raw.mode
  if (mode === 'duration') {
    const minutes = Number(raw.minutes)
    if (!isFiniteNumber(minutes) || minutes <= 0 || minutes > MAX_DURATION_MINUTES) {
      return { ok: false, message: `${label}时长需为 1 到 ${MAX_DURATION_MINUTES} 分钟之间的数字` }
    }
    return { ok: true, value: { mode: 'duration', minutes } }
  }
  if (mode === 'deadline') {
    const at = Number(raw.at)
    if (!isFiniteNumber(at) || at <= now) {
      return { ok: false, message: `${label}截止时间必须晚于当前时间` }
    }
    return { ok: true, value: { mode: 'deadline', at: Math.trunc(at) } }
  }
  return { ok: false, message: `${label}需要选择「时长」或「截止时间」` }
}

/** Resolve a validated time spec against an explicit task start. */
export function resolveTimeSpec(spec, startedAt) {
  if (spec === null || spec === undefined) return null
  if (spec.mode === 'duration') return startedAt + spec.minutes * MINUTE
  return spec.at
}

/**
 * Validate one task-rhythm config posted by the browser. Returns a compact
 * normalized copy (id fields dropped) or a user-facing validation failure.
 * Unknown fields are ignored rather than persisted.
 */
export function normalizeTaskConfig(input, now = Date.now()) {
  if (!isObject(input)) return { ok: false, message: '任务节奏配置无效' }

  const limit = normalizeTimeSpec(input.limit, '任务限时', now)
  if (!limit.ok) return limit
  const end = normalizeTimeSpec(input.end, '定时结束', now)
  if (!end.ok) return end

  let limitAt = null
  if (limit.value !== null) limitAt = resolveTimeSpec(limit.value, now)

  const rawReminders = Array.isArray(input.reminders) ? input.reminders : []
  if (rawReminders.length > MAX_REMINDERS) {
    return { ok: false, message: `定时提醒最多 ${MAX_REMINDERS} 条` }
  }
  const reminders = []
  for (let index = 0; index < rawReminders.length; index += 1) {
    const raw = rawReminders[index]
    if (!isObject(raw) || raw.enabled === false) continue
    const kind = raw.kind
    if (!['before-limit', 'after-limit', 'after-start'].includes(kind)) {
      return { ok: false, message: `第 ${index + 1} 条提醒的触发方式无效` }
    }
    const minutes = Number(raw.minutes)
    if (!isFiniteNumber(minutes) || minutes < 0 || minutes > MAX_DURATION_MINUTES) {
      return { ok: false, message: `第 ${index + 1} 条提醒的分钟数无效` }
    }
    if (kind !== 'after-start' && limitAt === null) {
      return { ok: false, message: '使用「限时前/限时后」提醒前，请先启用任务限时' }
    }
    if (kind === 'before-limit' && minutes <= 0) {
      return { ok: false, message: '「限时前」提醒需要大于 0 的提前分钟数' }
    }
    if (kind === 'before-limit' && minutes * MINUTE >= limitAt - now) {
      return { ok: false, message: '「限时前」提醒的提前量不能超过限时时长' }
    }
    if (kind === 'after-start' && minutes <= 0) {
      return { ok: false, message: '「开始后」提醒需要大于 0 的分钟数' }
    }
    const text = typeof raw.text === 'string' ? raw.text.trim() : ''
    if (text === '' || text.length > 500) {
      return { ok: false, message: `第 ${index + 1} 条提醒内容不能为空，且不超过 500 字` }
    }
    reminders.push({ kind, minutes, text })
  }

  let report = null
  if (isObject(input.report) && input.report.enabled !== false) {
    const mode = input.report.mode
    const firstMinutes = Number(input.report.firstMinutes)
    if (!['once', 'interval'].includes(mode)) {
      return { ok: false, message: '定时汇报方式需为「一次」或「每隔」' }
    }
    if (!isFiniteNumber(firstMinutes) || firstMinutes <= 0 || firstMinutes > MAX_DURATION_MINUTES) {
      return { ok: false, message: '首次汇报时间需为大于 0 的分钟数' }
    }
    if (mode === 'interval') {
      const everyMinutes = Number(input.report.everyMinutes)
      if (!isFiniteNumber(everyMinutes) || everyMinutes <= 0 || everyMinutes > MAX_DURATION_MINUTES) {
        return { ok: false, message: '每隔汇报的间隔需为大于 0 的分钟数' }
      }
      report = { mode, firstMinutes, everyMinutes }
    } else {
      report = { mode, firstMinutes }
    }
  } else if (input.report === null || input.report === undefined) {
    report = null
  }

  return { ok: true, config: { limit: limit.value, reminders, end: end.value, report } }
}

/** Whether a normalized config switches anything on. */
export function hasTaskRhythm(config) {
  return Boolean(
    config
    && (config.limit || config.end || config.report || (config.reminders && config.reminders.length > 0)),
  )
}

/**
 * Build all one-off schedule events from a normalized config. An interval
 * report contributes only its first event; the runtime appends later ones.
 */
export function buildSchedule(config, startedAt) {
  const events = []
  const limitAt = config.limit === null ? null : resolveTimeSpec(config.limit, startedAt)
  const endAt = config.end === null ? null : resolveTimeSpec(config.end, startedAt)

  if (limitAt !== null) {
    events.push({ id: 'limit', kind: 'limit', at: limitAt, label: '限时到点提醒' })
  }
  config.reminders.forEach((reminder, index) => {
    let at
    if (reminder.kind === 'before-limit') at = limitAt - reminder.minutes * MINUTE
    else if (reminder.kind === 'after-limit') at = limitAt + reminder.minutes * MINUTE
    else at = startedAt + reminder.minutes * MINUTE
    events.push({
      id: `reminder:${index}`,
      kind: 'reminder',
      at,
      label: `定时提醒 · ${formatMinutes(reminder.minutes)}`,
      text: reminder.text,
      reminderKind: reminder.kind,
      minutes: reminder.minutes,
    })
  })
  if (config.report !== null) {
    events.push({
      id: 'report:0',
      kind: 'report',
      at: startedAt + config.report.firstMinutes * MINUTE,
      label: '定时进度汇报',
      reportIndex: 0,
    })
  }
  if (endAt !== null) {
    events.push({ id: 'end', kind: 'end', at: endAt, label: '定时结束' })
  }
  events.sort((left, right) => left.at - right.at || String(left.id).localeCompare(String(right.id)))
  return { limitAt, endAt, events }
}

/** Add the next occurrence of an interval report after the one that just fired. */
export function nextReportEvent(config, firedAt, index) {
  if (!config.report || config.report.mode !== 'interval') return null
  if (index + 1 >= MAX_REPORT_EVENTS) return null
  return {
    id: `report:${index + 1}`,
    kind: 'report',
    at: firedAt + config.report.everyMinutes * MINUTE,
    label: '定时进度汇报',
    reportIndex: index + 1,
  }
}

const HIGH_KEYWORDS = [
  '整个项目', '全仓', '全仓库', '全项目', '整个仓库', '重构', '迁移', '从零', '从0', '从 0',
  '架构改造', '全面测试', '所有文件', '整个项目', 'whole repo', 'entire repo', 'entire project',
  'refactor', 'migrate', 'rewrite', 'from scratch',
]
const MEDIUM_KEYWORDS = [
  '实现', '开发', '新增', '新功能', '修复', '调试', '排查', '部署', '集成', '测试', '写一个',
  '编写', '搭建', '接入', '改造', 'implement', 'develop', 'feature', 'fix', 'debug', 'integrate',
  'deploy', 'build', 'create', 'add support',
]
const LIGHT_KEYWORDS = [
  '解释', '为什么', '是什么', '区别', '总结', '简要说明', '一句话', '看看', '回答', 'explain',
  'what is', 'why is', 'summar', 'in one sentence',
]

/**
 * Cheap, deterministic difficulty estimate from the latest user prompt. It is
 * intentionally conservative: the model gets the raw prompt and is asked to
 * make the final call before touching tools. Returns null for an empty prompt.
 */
export function heuristicDifficulty(prompt, limitMinutes = null) {
  const text = typeof prompt === 'string' ? prompt.trim() : ''
  if (text === '') return null
  const lower = text.toLowerCase()
  let minutes = 3
  let matched = []

  if (HIGH_KEYWORDS.some(word => lower.includes(word))) {
    minutes += 28
    matched.push('范围较大的工程任务')
  }
  let medium = 0
  for (const word of MEDIUM_KEYWORDS) {
    if (lower.includes(word) && !matched.includes(word)) {
      matched.push(word)
      medium += 1
    }
  }
  if (medium > 0) minutes += Math.min(24, 8 + medium * 4)
  if (LIGHT_KEYWORDS.some(word => lower.includes(word)) && medium === 0) minutes = Math.min(minutes, 3)

  minutes += Math.min(14, Math.floor(text.length / 180))
  const listItems = text.split(/\r?\n/).filter(line => /^\s*(?:[-*]|\d+[.)、])\s+/.test(line)).length
  if (listItems > 1) minutes += Math.min(18, listItems * 3)
  if (/`[^`]+`[\s\S]*`[^`]+`[\s\S]*`[^`]+`/.test(text)) minutes += 4
  minutes = Math.max(1, Math.round(minutes))

  const level = minutes <= 10 ? 'low' : minutes <= 30 ? 'medium' : 'high'
  const likelyInfeasible = isFiniteNumber(limitMinutes) && limitMinutes > 0 && minutes > limitMinutes
  return {
    estimateMinutes: minutes,
    level,
    likelyInfeasible,
    reasons: matched.slice(0, 5),
  }
}

/** Build the early feasibility reminder injected before the first model step. */
export function feasibilityNotice(difficulty, remainingMinutes) {
  if (!difficulty || !difficulty.likelyInfeasible) return ''
  return [
    '[Mission Control 限时预警]',
    `距离限时结束仅剩约 ${formatMinutes(Math.max(0, remainingMinutes))}。根据本次提示词，这类任务预计至少需要约 ${formatMinutes(difficulty.estimateMinutes)}。`,
    '如果按当前范围继续，很可能无法按时完成。请优先在动手前直接提醒用户：说明预计耗时与当前限时不足，并给出「缩小范围 / 延长时间 / 先做最小可行部分」的选项。',
    '不要先执行文件修改或命令再提醒；这是限时约束下的必要说明。',
  ].join('\n')
}

export const __test__ = { MINUTE, MAX_DURATION_MINUTES, MAX_REMINDERS }
