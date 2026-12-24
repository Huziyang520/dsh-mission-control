# Changelog

## 1.0.0 — 2026-12-24

First release.

- Added **Answer only** and **Plan only** choices to the session permission selector, with per-Agent tool guards and scoped tool restrictions (read-only lookup whitelist).
- Added the Plan-only two-step button flow: editable destination (default workspace `plans/`), heading-derived Markdown filename with collision suffix, path validation, then the execute confirmation that restores the previous writable preset and sends a normal user message.
- Added the aggregated task-rhythm dock: time limit (duration or deadline), multiple reminders (before/after limit or after start), timed end via `agent.cancel`, and one-off/interval progress reports.
- Added prompt-based difficulty estimation with a before-first-step feasibility warning.
- Added the `mission_control_report` tool, persisted per-Session inbox, bottom-right collapsible inbox overlay, unread state and clearing.
- Added basic presets, localStorage memory of last pre-send choices and reset.
- Added original icon, detail document, preview artwork, and MIT + NO CLAUDE (MITNC-1.0) license.
