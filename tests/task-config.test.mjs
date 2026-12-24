import test from 'node:test'
import assert from 'node:assert/strict'
import {
  buildSchedule, expandTemplate, feasibilityNotice, heuristicDifficulty,
  normalizeTaskConfig, nextReportEvent, resolveTimeSpec,
} from '../src/host/task-config.js'

const NOW = 1_800_000_000_000

test('normalizeTaskConfig accepts an empty rhythm as a valid clear command', () => {
  const result = normalizeTaskConfig({ limit: null, reminders: [], end: null, report: null }, NOW)
  assert.equal(result.ok, true)
  assert.deepEqual(result.config, { limit: null, reminders: [], end: null, report: null })
})

test('normalizeTaskConfig validates duration, deadline and reminders', () => {
  const ok = normalizeTaskConfig({
    limit: { mode: 'duration', minutes: 60 },
    reminders: [{ kind: 'before-limit', minutes: 15, text: '还剩{remaining}' }],
    end: { mode: 'duration', minutes: 60 },
    report: { mode: 'once', firstMinutes: 45 },
  }, NOW)
  assert.equal(ok.ok, true)
  assert.equal(ok.config.limit.minutes, 60)
  assert.equal(ok.config.reminders[0].kind, 'before-limit')

  assert.equal(normalizeTaskConfig({ limit: { mode: 'duration', minutes: 0 } }, NOW).ok, false)
  assert.equal(normalizeTaskConfig({ limit: { mode: 'deadline', at: NOW - 1 } }, NOW).ok, false)
  assert.equal(normalizeTaskConfig({ reminders: [{ kind: 'before-limit', minutes: 2, text: 'x' }] }, NOW).ok, false)
  assert.equal(normalizeTaskConfig({
    limit: { mode: 'duration', minutes: 10 },
    reminders: [{ kind: 'before-limit', minutes: 20, text: 'x' }],
  }, NOW).ok, false)
  assert.equal(normalizeTaskConfig({ report: { mode: 'interval', firstMinutes: 30, everyMinutes: 0 } }, NOW).ok, false)
})

test('buildSchedule computes before/after offsets and reports', () => {
  const config = normalizeTaskConfig({
    limit: { mode: 'duration', minutes: 60 },
    reminders: [
      { kind: 'before-limit', minutes: 15, text: '15 left' },
      { kind: 'after-limit', minutes: 5, text: 'over' },
      { kind: 'after-start', minutes: 10, text: 'started' },
    ],
    end: { mode: 'duration', minutes: 70 },
    report: { mode: 'interval', firstMinutes: 30, everyMinutes: 30 },
  }, NOW).config
  const started = NOW + 1000
  const built = buildSchedule(config, started)
  assert.equal(built.limitAt, started + 60 * 60_000)
  assert.equal(built.endAt, started + 70 * 60_000)
  assert.equal(built.events.length, 6)
  const byId = Object.fromEntries(built.events.map(e => [e.id, e]))
  assert.equal(byId['reminder:0'].at, started + 45 * 60_000)
  assert.equal(byId['reminder:1'].at, started + 65 * 60_000)
  assert.equal(byId['reminder:2'].at, started + 10 * 60_000)
  assert.equal(byId['report:0'].at, started + 30 * 60_000)
  assert.equal(nextReportEvent(config, byId['report:0'].at, 0).at, started + 60 * 60_000)
  assert.equal(nextReportEvent({ ...config, report: { mode: 'once', firstMinutes: 1 } }, 0, 0), null)
})

test('expandTemplate fills all placeholders and never exposes negatives', () => {
  const text = expandTemplate('剩 {remaining} / 超 {over} / 已用 {elapsed} / 限 {limit}', {
    remainingMs: -5_000, overMs: 125_000, elapsedMs: 3_600_000, limitMs: 60 * 60_000,
  })
  assert.equal(text, '剩 0 分钟 / 超 3 分钟 / 已用 1 小时 / 限 1 小时')
})

test('resolveTimeSpec handles duration and absolute deadline', () => {
  assert.equal(resolveTimeSpec({ mode: 'duration', minutes: 2 }, 1000), 121000)
  assert.equal(resolveTimeSpec({ mode: 'deadline', at: 999999 }, 1000), 999999)
  assert.equal(resolveTimeSpec(null, 1000), null)
})

test('heuristic difficulty reacts to prompt weight and marks infeasible', () => {
  const light = heuristicDifficulty('解释一下这个函数为什么报错', 5)
  assert.equal(light.level, 'low')
  assert.equal(light.likelyInfeasible, false)
  const hard = heuristicDifficulty('请对整个项目进行重构，实现全部新功能并修复所有问题。\n- 1\n- 2\n- 3\n- 4', 5)
  assert.equal(hard.level, 'high')
  assert.equal(hard.likelyInfeasible, true)
  assert.match(feasibilityNotice(hard, 5), /限时预警/)
  assert.match(feasibilityNotice(hard, 5), /不是硬性约束/)
  assert.doesNotMatch(feasibilityNotice(hard, 5), /限时约束下/)
  assert.equal(heuristicDifficulty('', 5), null)
})
