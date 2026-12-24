# Changelog

## 1.1.0 — 2026-12-24

- Moved the task command bar out of the composer statistic row to a quiet bottom-left corner pill; the Plan confirmation strip stays in the composer dock and takes its own line only when a Plan prompt is active.
- Refined the UI toward the host DSH design system: native primary/hover/outline button tokens, menu surface material, elevation, radius, font sizes and hover colors.
- Added **custom task-rhythm presets**: save the current settings under a name, reuse them, delete them, with absolute deadlines frozen as relative minutes.
- Host-persisted UI preferences (draft, custom presets, inbox expanded) now live with the plugin state instead of localStorage. State lives inside the plugin package (`<plugin>/.state/state.json`) so removing the plugin removes its data; the old profile-level store is migrated once and deleted. Legacy localStorage keys are removed on first load.

## 1.0.0 — 2026-12-24

First release.

- Added **Answer only** and **Plan only** choices to the session permission selector, with per-Agent tool guards and scoped tool restrictions (read-only lookup whitelist).
- Added the Plan-only two-step button flow: editable destination (default workspace `plans/`), heading-derived Markdown filename with collision suffix, path validation, then the execute confirmation that restores the previous writable preset and sends a normal user message.
- Added the aggregated task-rhythm dock: time limit (duration or deadline), multiple reminders (before/after limit or after start), timed end via `agent.cancel`, and one-off/interval progress reports.
- Added prompt-based difficulty estimation with a before-first-step feasibility warning.
- Added the `mission_control_report` tool, persisted per-Session inbox, bottom-right collapsible inbox overlay, unread state and clearing.
- Added basic presets, localStorage memory of last pre-send choices and reset.
- Added original icon, detail document, preview artwork, and MIT + NO CLAUDE (MITNC-1.0) license.
