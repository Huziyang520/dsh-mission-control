import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {
  defaultPlanDirectory, extractPlanMarkdown, planTitle, resolvePlanTarget, writePlanFile,
} from '../src/host/plan-path.js'
import { createStateStore } from '../src/host/state-store.js'

function tempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-mc-'))
}

test('resolvePlanTarget defaults to workspace/plans and creates it', () => {
  const cwd = tempDir()
  const result = resolvePlanTarget(cwd, defaultPlanDirectory(cwd))
  assert.equal(result.ok, true)
  assert.equal(result.target.mode, 'dir')
  assert.equal(fs.statSync(path.join(cwd, 'plans')).isDirectory(), true)
})

test('resolvePlanTarget rejects empty, file-as-directory and existing .md', () => {
  const cwd = tempDir()
  assert.equal(resolvePlanTarget(cwd, '').ok, false)
  fs.writeFileSync(path.join(cwd, 'not-a-dir'), 'x')
  assert.equal(resolvePlanTarget(cwd, path.join(cwd, 'not-a-dir')).ok, false)
  const file = path.join(cwd, 'exists.md')
  fs.writeFileSync(file, '# old')
  assert.equal(resolvePlanTarget(cwd, file).ok, false)
})

test('writePlanFile derives a heading filename and never overwrites', () => {
  const cwd = tempDir()
  const target = resolvePlanTarget(cwd, path.join(cwd, 'plans')).target
  const one = writePlanFile(target, '# 修复登录流程\n\n1. 探索', 1)
  assert.equal(one.ok, true)
  assert.equal(path.basename(one.path), '修复登录流程.md')
  assert.match(fs.readFileSync(one.path, 'utf8'), /1\. 探索/)
  const two = writePlanFile(target, '# 修复登录流程\n\n2. 别的内容', 2)
  assert.equal(two.ok, true)
  assert.equal(path.basename(two.path), '修复登录流程-2.md')
})

test('writePlanFile works with an explicit .md path and strips an outer fence', () => {
  const cwd = tempDir()
  const target = resolvePlanTarget(cwd, path.join(cwd, 'my-plan.md')).target
  const markdown = extractPlanMarkdown('```markdown\n# 部署方案\n\n- 步骤一\n```')
  assert.equal(markdown, '# 部署方案\n\n- 步骤一')
  const written = writePlanFile(target, markdown, 3)
  assert.equal(written.ok, true)
  assert.equal(written.path, path.join(cwd, 'my-plan.md'))
  assert.equal(planTitle(markdown), '部署方案')
})

test('state store round-trips session inbox and task data', () => {
  const dir = tempDir()
  const first = createStateStore(dir)
  first.load()
  const entry = first.forSession('s1')
  entry.inbox.push({ id: 'm1', text: 'hi', ts: 1, read: false })
  entry.task = { phase: 'running', config: { reminders: [] } }
  first.save()
  first.close()
  const second = createStateStore(dir)
  second.load()
  assert.equal(second.forSession('s1').inbox[0].text, 'hi')
  assert.equal(second.forSession('s1').task.phase, 'running')
})
