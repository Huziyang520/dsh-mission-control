# Changelog

## 1.3.12 — 2026-12-25

- **限制是临时的**：优先回答/优先Plan 的模式提示词明确说明「当前会话权限下部分工具被临时限制，切回普通权限后自动恢复，不影响后续对话」。
- 优先回答：移除 `/(?:^|_)(?:write|edit|patch)(?:_|$)/i` 正则，只精确禁用 `write` / `edit` / `apply_patch`，不再误伤 `todo_write` 等工具；`restrict` 改为 `{ deny }` 列表并跳过保留入口 `run_code`。
- Agent 预设切换：监听 `tools/change`，在预设重新装配或新工具注册后重建各 Agent 的 deny 名单，新带入的非白名单工具也会被隐藏；忽略本插件自己 `restrict` 触发的变更，避免刷新循环。
- 任务节奏：Agent 运行中应用配置立即开始计时；手动取消回到 `armed`，定时结束进入 `ended`，自然完成/关闭开关进入 `off`；重启后 `running` 任务保留已保存的绝对时间并重排未触发事件，过期事件仅在 Agent 确实有打开的 turn 时触发；`user-questions/request` 改为计数式暂停。
- 状态存储：默认目录迁回 `$DSH_PROFILE_DIR/mission-control`（不再放可被更新删除的插件包 `.state`），旧包内状态首次加载时单向复制；`save()` 返回布尔值并上报错误，不再静默吞掉写盘失败；偏好新增按会话隔离的 `drafts`。
- Plan：生成中保留可见的「正在生成详细 Plan…」行；只在 `turn/start` 绑定的轮次正常 `completed` 时才写文件，被中止/报错/重启中断给出失败提示且不落盘；执行 Plan 时若发送执行消息失败不再先删掉 Plan 与权限记录；退出 Plan-only 到 Answer-only 会撤销只读预设并保留文件 guard。
- 模式：`POST mode` 对 `danger-full-access` / `auto` 要求 `confirmed: true`（客户端确认弹窗已带上）；使用内建 `/permission` 退出特殊模式时清理 `plans` / `pendingPlan` / `prePlanPreset`；避免重复追加 `permission/preset`；新增模式缓存。
- 汇报回退：处理过一条 assistant 消息后即结算 `pendingReportAt`，暂停时清空，避免把后续无关文本或重启后的内容当作汇报；插件消息带 `origin: 'mission-control'` 标记，重启后仍能与真实用户消息区分。
- 限时预警改为由系统提示呈现，不再以 `source.kind:'user'` 注入对话冒充用户消息。
- 任务面板：应用前立即保存草稿（不再丢失 300ms 防抖内的最后编辑）；自定义预设保存/更新/删除失败和任务节奏开关失败都会显示错误；修正英文 `permission.planOnly.desc` 文案。
- 测试新增运行中即时计时、重启恢复、`todo_write` 不被误禁、确认参数、占位会话开关、按会话草稿合并等回归用例。

## 1.3.11 — 2026-12-24

- 任务限时 is a reminder, not a hard constraint: the rhythm prompt / 限时预警 / 到点提醒 / panel hint no longer demand the model stop or sacrifice quality for the deadline. 定时结束 (`agent.cancel`) remains the only forced stop.
- 优先回答 keeps a narrow guard: only file-modifying tools (`write` / `edit` / `apply_patch`) are blocked (guard + hidden), everything else stays usable and the built-in permission preset is unchanged. Its prompt now says to use the prior conversation as the primary basis and quickly answer from 往期任务 and the user's question.

## 1.3.10 — 2026-12-24

- Move 保存修改 out of the crowded preset-chip row into a full-width bar at the bottom of the configure dialog (it now names the selected preset and sits right above the footer).
- 优先回答 no longer disables tools: no tool guard/restrict whitelist and it no longer forces the built-in read-only permission. Its prompt-level 「优先回答设定」 (answer from prior progress, don't continue the task, be concise) is kept; 优先Plan is still hard-restricted as before.

## 1.3.9 — 2026-12-24

- Stop 添加提醒 from clearing `presetId` back to 无预设（不保存）; editing a selected preset (including adding a reminder) now keeps it selected, so the 保存修改 button stays available. Require a page refresh after installing so the new client bundle is loaded.

## 1.3.8 — 2026-12-24

- Save edits to a custom preset: selecting a custom preset now shows a 保存修改 button that writes the current form back to that preset (previously only 新增预设 existed, so an edited preset could not be saved).

## 1.3.7 — 2026-12-24

- Fix the configure dialog being unusable after the dock drag was added: the dialog is portaled to `document.body`, but React still bubbled its pointer events through the dock root, so any pointerdown inside an input ran `startDockDrag` (`preventDefault` blocked focus → couldn't type; `setPointerCapture` made the dock jump and hijacked the dialog's own drag). The dock drag now ignores events whose DOM target is not inside the dock, and the dialog backdrop stops propagation.

## 1.3.6 — 2026-12-24

- Fix the collapsed dock expand button: the drag handler no longer captures/preventDefaults on `.mc-edge-open`, so a plain click expands again; dragging still works from the header/gutter.

## 1.3.5 — 2026-12-24

- Completed tasks now switch the task rhythm **off** (`phase: 'off'`) while preserving the preset — the next message no longer silently starts a new timer.
- Add a sliding task-rhythm switch to both the expanded dock header and the collapsed 32px handle; on/off via `POST task/toggle`. Turning off ends the round without cancelling the running agent (the separate 取消任务 button still does that).
- The dock can now be dragged vertically along the conversation's left edge; position is persisted as `dockBottom`.
- Inbox overlay is shown only while a Conversation is focused (not on other pages).

## 1.3.4 — 2026-12-24

- Add the expanded dock's **取消任务** button while a task rhythm is running/paused: it ends the round and cancels the live Agent (`task/cancel`, hook reason `mission-control:manual-cancel`). The saved rhythm returns to armed and does not resume the aborted turn.
- README: correct the Git-installed update path — re-entering the same GitHub URL in Add plugin fails with 「无法从依赖变更中确定安装了哪一个包」; use 插件 → 发现 → 更新, and back up `.state/state.json` first.

## 1.3.3 — 2026-12-24

- Fix a late timer race: after the transcript reaches `turn/end`, a due report timer is now marked skipped instead of calling `agent.steer` and injecting a report prompt after the task already completed. Timer callbacks also verify the snapshot's last turn boundary is not `turn/end` before steering.

## 1.3.2 — 2026-12-24

- New-conversation hero can fully expand the task dock (no transcript gutter means use full card width, not a 120px clamp).
- Keep the chosen preset selected while editing its fields; widen number inputs (88px, reminder 82px); show the current preset (or 无预设) in the dock card.
- Inbox is permanently shown; with no reports the pill shows Empty and the opened panel shows the empty-state text.
- README: document the in-place overwrite update path in Add plugin (no delete/reinstall, keep `.state` data).

## 1.3.1 — 2026-12-24

- A brand-new conversation without a Session id now gets the same task rhythm entry: ComposerDock publishes a new-conversation placeholder, the host supports its armed task, and the first user message adopts the rhythm into the real Session and starts timing.
- Keep the expanded edge card's 收起 button visible when the available gutter squeezes the card: the title now truncates instead of pushing the control out.

## 1.3.0 — 2026-12-24

- Re-anchor the collapsed task dock to the Conversation column's own lower-left edge as a 32px border-attached icon handle in the transcript gutter — never the window corner or a card over message text. Collapsed is icon-only; clicking expands a compact summary card with an explicit 收起 control; the expanded preference is persisted as `dockExpanded`.
- Redesign task settings controls: outline preset chips with a brand-tinted selected state instead of flat grey blocks, hairline section cards, cleaner inputs and a quieter footer.
- Remove the README preview artwork and `docs/preview.svg`.

## 1.2.0 — 2026-12-24

- Rename the two custom permissions to 优先回答 / 优先Plan; restore the host permission menu style and only append two rows.
- Task rhythm now starts on a genuine user message and stops on task completion; pauses during blocking questions and user pause, resumes on answer/continue/new message without losing remaining time.
- Built-in preset names no longer contain durations; add 无预设（不保存）, standalone 清空, named custom presets.
- Corner dock becomes a collapsible draggable vertical card (auto-collapse on narrow layouts); settings panel draggable, closes on backdrop click, collapses after Apply, and stops pointer pass-through.
- Plan file now writes under the default workspace plans/ path reliably; each turn gets its own inline prompt directly below its answer, and choosing yes/close immediately removes only that prompt.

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
