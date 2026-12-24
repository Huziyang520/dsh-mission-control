/** Pure form <-> API config helpers for the task-rhythm panel. */

export const DEFAULT_REMINDER_TEXT = '当前任务花费时间较长，我给你预留的时间还剩{remaining}，请尽快完成。'
let uid = 0
function newId() { uid += 1; return `r${Date.now()}-${uid}` }

export const PRESETS = [
  {
    id: 'focus60',
    labelKey: 'panel.preset.focus60',
    form: {
      limit: { enabled: true, mode: 'duration', minutes: '60', at: '' },
      reminders: [{ id: 'preset-focus', enabled: true, kind: 'before-limit', minutes: '15', text: DEFAULT_REMINDER_TEXT }],
      end: { enabled: true, mode: 'duration', minutes: '60', at: '' },
      report: { enabled: true, mode: 'once', firstMinutes: '45', everyMinutes: '30' },
    },
  },
  {
    id: 'sprint25',
    labelKey: 'panel.preset.sprint25',
    form: {
      limit: { enabled: true, mode: 'duration', minutes: '25', at: '' },
      reminders: [{ id: 'preset-sprint', enabled: true, kind: 'before-limit', minutes: '5', text: DEFAULT_REMINDER_TEXT }],
      end: { enabled: true, mode: 'duration', minutes: '25', at: '' },
      report: { enabled: true, mode: 'once', firstMinutes: '18', everyMinutes: '10' },
    },
  },
  {
    id: 'report30',
    labelKey: 'panel.preset.report30',
    form: {
      limit: { enabled: false, mode: 'duration', minutes: '60', at: '' },
      reminders: [],
      end: { enabled: false, mode: 'duration', minutes: '60', at: '' },
      report: { enabled: true, mode: 'interval', firstMinutes: '30', everyMinutes: '30' },
    },
  },
  {
    id: 'clear',
    labelKey: 'panel.preset.clear',
    form: {
      limit: { enabled: false, mode: 'duration', minutes: '60', at: '' },
      reminders: [],
      end: { enabled: false, mode: 'duration', minutes: '60', at: '' },
      report: { enabled: false, mode: 'once', firstMinutes: '45', everyMinutes: '30' },
    },
  },
]

function clonePreset(id = 'focus60') {
  const preset = PRESETS.find(item => item.id === id) ?? PRESETS[0]
  return { presetId: preset.id, ...structuredClone(preset.form) }
}

export function defaultForm() {
  return clonePreset('focus60')
}

export function presetForm(id) {
  return clonePreset(id)
}

export function toLocalInput(ms) {
  if (typeof ms !== 'number' || !Number.isFinite(ms)) return ''
  const d = new Date(ms)
  const pad = value => String(value).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function localInputToMs(value) {
  if (typeof value !== 'string' || value === '') return NaN
  const parsed = new Date(value).getTime()
  return Number.isFinite(parsed) ? parsed : NaN
}

/** Convert the active server config back into editable form state (or null). */
export function formFromConfig(config) {
  if (!config) return null
  const form = defaultForm()
  form.presetId = null
  if (config.limit) {
    form.limit = {
      enabled: true,
      mode: config.limit.mode,
      minutes: String(config.limit.minutes ?? 60),
      at: config.limit.mode === 'deadline' ? toLocalInput(config.limit.at) : '',
    }
  } else {
    form.limit = { enabled: false, ...form.limit }
  }
  form.reminders = (config.reminders ?? []).map(reminder => ({
    id: newId(), enabled: true, kind: reminder.kind, minutes: String(reminder.minutes), text: reminder.text,
  }))
  if (config.end) {
    form.end = {
      enabled: true,
      mode: config.end.mode,
      minutes: String(config.end.minutes ?? 60),
      at: config.end.mode === 'deadline' ? toLocalInput(config.end.at) : '',
    }
  } else {
    form.end = { enabled: false, ...form.end }
  }
  if (config.report) {
    form.report = {
      enabled: true,
      mode: config.report.mode,
      firstMinutes: String(config.report.firstMinutes),
      everyMinutes: String(config.report.everyMinutes ?? 30),
    }
  } else {
    form.report = { enabled: false, ...form.report }
  }
  return form
}

/** Build the JSON API body; returns a validation message rather than throwing. */
export function formToConfig(form) {
  const minutesOf = (value) => {
    const number = Number(value)
    return Number.isFinite(number) ? number : NaN
  }
  const timeSpec = (part, label) => {
    if (!part.enabled) return { ok: true, value: null }
    if (part.mode === 'duration') {
      const minutes = minutesOf(part.minutes)
      if (!Number.isFinite(minutes) || minutes <= 0) return { ok: false, message: `${label}需要填写大于 0 的分钟数` }
      return { ok: true, value: { mode: 'duration', minutes } }
    }
    const at = localInputToMs(part.at)
    if (!Number.isFinite(at)) return { ok: false, message: `${label}需要填写有效的截止时间` }
    return { ok: true, value: { mode: 'deadline', at } }
  }

  const limit = timeSpec(form.limit, '任务限时')
  if (!limit.ok) return limit
  const end = timeSpec(form.end, '定时结束')
  if (!end.ok) return end
  const reminders = []
  for (const reminder of form.reminders) {
    if (reminder.enabled === false) continue
    const minutes = minutesOf(reminder.minutes)
    if (!Number.isFinite(minutes) || minutes < 0) return { ok: false, message: '定时提醒的分钟数无效' }
    const text = String(reminder.text ?? '').trim()
    if (text === '') return { ok: false, message: '定时提醒内容不能为空' }
    reminders.push({ kind: reminder.kind, minutes, text })
  }
  let report = null
  if (form.report.enabled) {
    const firstMinutes = minutesOf(form.report.firstMinutes)
    if (!Number.isFinite(firstMinutes) || firstMinutes <= 0) return { ok: false, message: '首次汇报需要填写大于 0 的分钟数' }
    if (form.report.mode === 'interval') {
      const everyMinutes = minutesOf(form.report.everyMinutes)
      if (!Number.isFinite(everyMinutes) || everyMinutes <= 0) return { ok: false, message: '每隔汇报需要填写大于 0 的分钟数' }
      report = { mode: 'interval', firstMinutes, everyMinutes }
    } else {
      report = { mode: 'once', firstMinutes }
    }
  }
  return { ok: true, config: { limit: limit.value, reminders, end: end.value, report } }
}

export function addReminder(form) {
  return {
    ...form,
    presetId: null,
    reminders: [...form.reminders, { id: newId(), enabled: true, kind: 'after-start', minutes: '30', text: '任务已进行{elapsed}，请加快进度。' }],
  }
}

/** Freeze the current editable form as a reusable saved preset. Absolute
 *  deadlines are converted to relative minutes so a preset stays valid later. */
export function toPresetForm(form, now = Date.now()) {
  const clone = structuredClone(form)
  clone.presetId = null
  for (const key of ['limit', 'end']) {
    const part = clone[key]
    if (!part.enabled) continue
    if (part.mode === 'deadline') {
      const at = localInputToMs(part.at)
      if (!Number.isFinite(at) || at <= now) return { ok: false, message: '当前截止时间已过，无法保存为预设' }
      part.mode = 'duration'
      part.minutes = String(Math.max(1, Math.ceil((at - now) / 60_000)))
      part.at = ''
    }
  }
  const checked = formToConfig(clone)
  if (!checked.ok) return checked
  return { ok: true, form: clone }
}

export const __test__ = { newId }
