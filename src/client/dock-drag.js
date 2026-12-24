/**
 * True only for pointer events that originate inside this dock's own DOM
 * subtree. The configure dialog is portaled to document.body: React still
 * bubbles its events through the component tree back to the dock root, but
 * the DOM target is not inside `currentTarget`. Those events must never
 * start a dock drag: preventDefault() would block input focus and pointer
 * capture would hijack every following pointer move.
 */
export function isDockDragEvent(currentTarget, target) {
  return Boolean(
    currentTarget &&
    target &&
    typeof currentTarget.contains === 'function' &&
    currentTarget.contains(target),
  )
}
