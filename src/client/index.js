/** Browser half: permission control, task dock, Plan prompt and inbox overlay. */
import { createElement } from 'react'
import { PermissionControl } from './permission-control.jsx'
import { MissionDock } from './mission-dock.jsx'
import { ComposerDock, PlanTurnTail } from './plan-dock.jsx'
import { InboxOverlay } from './inbox.jsx'
import { NS, en, zh } from './locales.js'
import { disposePolling } from './store.js'
import { CSS } from './styles.js'

export const inject = ['slots', 'locale', 'remote', 'remote.permissionPresets']

export function apply(ctx) {
  ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'dsh-mission-control: dictionaries')

  // One-time cleanup of keys used by 1.0.0. Preferences now live in the Host
  // state file inside the plugin package, so uninstalling removes them too.
  try {
    window.localStorage.removeItem('dsh-mission-control:draft:v1')
    window.localStorage.removeItem('dsh-mission-control:inbox-expanded')
  } catch { /* storage unavailable */ }

  ctx.effect(() => {
    const tag = document.createElement('style')
    tag.dataset.plugin = 'dsh-mission-control'
    tag.dataset.pluginCss = 'dsh-mission-control/client.css'
    tag.textContent = CSS
    document.head.appendChild(tag)
    return () => { tag.remove() }
  }, 'dsh-mission-control: styles')

  const PermissionSlot = props => createElement(PermissionControl, { ...props, ctx })
  const DockSlot = props => createElement(ComposerDock, props)
  const InboxSlot = props => createElement(InboxOverlay, props)

  // Single-slot shadowing: a lower numeric priority renders instead of the
  // shipped permission control. It keeps the same standard slot props and
  // reproduces the built-in risk confirmation for Full access / Auto review.
  ctx.slots.inject('conversation.input.permission', () => ctx.slots.register({
    name: 'conversation.input.permission',
    priority: -100,
    locale: NS,
  }, PermissionSlot))

  ctx.slots.inject('conversation.composer.dock', () => ctx.slots.register({
    name: 'conversation.composer.dock',
    id: 'dsh-mission-control',
    order: 5,
    locale: NS,
  }, DockSlot))

  ctx.slots.inject('conversation.chat.turnTail', () => ctx.slots.register({
    name: 'conversation.chat.turnTail',
    id: 'dsh-mission-control-plan',
    order: 9,
    locale: NS,
  }, PlanTurnTail))

  ctx.slots.inject('shell.overlay', () => ctx.slots.register({
    name: 'shell.overlay',
    id: 'dsh-mission-control-corner',
    order: 74,
    locale: NS,
  }, MissionDock))

  ctx.slots.inject('shell.overlay', () => ctx.slots.register({
    name: 'shell.overlay',
    id: 'dsh-mission-control-inbox',
    order: 75,
    locale: NS,
  }, InboxSlot))

  ctx.effect(() => () => { disposePolling() }, 'dsh-mission-control: polling teardown')
}
