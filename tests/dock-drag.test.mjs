import test from 'node:test'
import assert from 'node:assert/strict'
import { isDockDragEvent } from '../src/client/dock-drag.js'

test('dock drag ignores pointer events bubbled out of a portal', () => {
  const input = { id: 'panel-input' }
  const button = { id: 'dock-button' }
  const dock = { contains: (node) => node === button }

  assert.equal(isDockDragEvent(dock, button), true)
  assert.equal(isDockDragEvent(dock, input), false)
  assert.equal(isDockDragEvent(dock, null), false)
  assert.equal(isDockDragEvent(null, button), false)
})
