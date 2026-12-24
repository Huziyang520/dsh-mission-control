import test from 'node:test'
import assert from 'node:assert/strict'
import { PRESETS, defaultForm, formFromConfig, formToConfig, presetForm, toLocalInput } from '../src/client/task-form.js'

test('defaults are a valid focus preset that includes limit, reminder, end and report', () => {
  const built = formToConfig(defaultForm())
  assert.equal(built.ok, true)
  assert.equal(built.config.limit.minutes, 60)
  assert.equal(built.config.reminders[0].kind, 'before-limit')
  assert.equal(built.config.reminders[0].minutes, 15)
  assert.equal(built.config.end.minutes, 60)
  assert.equal(built.config.report.firstMinutes, 45)
  assert.equal(PRESETS.length, 4)
})

test('form -> config handles disabled sections, interval report and deadline', () => {
  const form = presetForm('report30')
  const built = formToConfig(form)
  assert.equal(built.ok, true)
  assert.equal(built.config.limit, null)
  assert.equal(built.config.end, null)
  assert.equal(built.config.report.mode, 'interval')
  assert.equal(built.config.report.everyMinutes, 30)

  const error = formToConfig({ ...form, limit: { enabled: false, mode: 'deadline', minutes: '60', at: '' }, report: { ...form.report, firstMinutes: '0' } })
  assert.equal(error.ok, false)
})

test('formFromConfig round-trips active config including absolute deadline', () => {
  const at = Math.floor((Date.now() + 3_600_000) / 60_000) * 60_000
  const config = {
    limit: { mode: 'deadline', at },
    reminders: [{ kind: 'after-start', minutes: 5, text: 'hi' }],
    end: null,
    report: { mode: 'once', firstMinutes: 10 },
  }
  const form = formFromConfig(config)
  assert.equal(form.limit.mode, 'deadline')
  assert.equal(form.limit.at, toLocalInput(at))
  assert.equal(form.reminders[0].kind, 'after-start')
  const built = formToConfig(form)
  assert.equal(built.ok, true)
  assert.equal(built.config.limit.at, at)
})
