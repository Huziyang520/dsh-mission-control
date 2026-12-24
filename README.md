# dsh-mission-control · 任务指挥台

[![License: MITNC-1.0](https://img.shields.io/badge/License-MITNC--1.0-red.svg)](LICENSE)

为 DeepSeek Harness（DSH）增加两种更克制的会话权限，以及一套聚合在对话窗格左下边缘的任务节奏控制：

- **优先回答** — 只根据此前进展回答，尽量不运行命令，不主动继续任务，回答精简。
- **优先Plan** — 在仅可查看的基础上只读规划。回答后出现「是否生成详细可执行 Plan 到（路径）」按钮，用户确认后把详细 Plan 写成 Markdown；随后出现「是否按 Plan 执行？（也可以开新会话执行）」。
- **任务节奏** — 任务限时、定时提醒、定时结束、定时汇报聚合管理；带基本预设和可新增的自定义预设，并记住上次发送前的选择。
- **对话收件箱** — 右下角常驻，可折叠/展开；无汇报时显示为空。定时汇报和 Agent 主动汇报都在这里，不打断任务。

> 目标运行版本：DSH `0.3.0-rc.5`。本仓库的 `lib/` 已提交构建产物，克隆后即可作为本地插件目录使用，不需要先 `npm install` 才能被 DSH 加载。

## 安装（由用户自行决定）

本仓库交付的是**可安装插件包**，不会自动写入你的 profile。

- 在 DSH 的 Plugins → Add plugin 中选择本目录（或 GitHub 安装入口）；或
- 用插件管理器把本地目录 `dsh-mission-control` 作为 bundle 安装；
- 或把仓库地址加入 profile 的插件来源（按你的 DSH 版本菜单操作）。

安装后建议新开一个会话查看：输入框左侧的权限选择器应出现「优先回答」「优先Plan」，对话窗格左下边缘应出现 32px 的「任务指挥台」图标按钮（悬停可见状态；点击展开摘要卡）。

### 覆盖更新（保留已有数据）

**不要用「添加插件」重输同一个 GitHub 地址**：已安装的是 Git 依赖，pnpm 会判定 `Already up to date`；DSH 靠「依赖变更」识别安装了哪个包，于是会报「无法从依赖变更中确定安装了哪一个包」。这不是插件损坏，profile 也会被 Host 还原，数据未被改动。

正确做法：

1. 先备份状态：把 `C:\Users\HP\.dsh\profiles\desktop\node_modules\dsh-mission-control\.state\state.json` 复制到别处。插件状态（草稿、自定义预设、收件箱）都在这个文件里；DSH 的更新流程会先移除旧包，可能一并删掉 `.state`。
2. 到 **插件 → 发现** 标签页找到 `dsh-mission-control`，点「更新」。
3. 更新后把备份的 `state.json` 放回同一 `.state` 路径，刷新页面或重新打开会话。

如果「发现」页没有出现它：在 **Plugins → Add plugin** 里用带新提交的 Git 地址（例如 `https://github.com/Huziyang520/dsh-mission-control#47b48d9c8cecb7e3e7a7f145f78c7d39f7d57609`；也可以只写 `github:Huziyang520/dsh-mission-control#47b48d9c8cecb7e3e7a7f145f78c7d39f7d57609`）重新安装，再恢复 `.state`。

## 使用

### 会话权限选择器

点击输入框工具行的权限按钮，菜单会保留宿主原有的权限预设，并新增两项：

| 选项 | 行为 |
|---|---|
| 优先回答 | 以先前的对话为主要依据，快速根据往期任务和用户的问题生成回答；不主动继续任务，回答尽量精简。只禁用**文件修改类工具**（`write`、`edit`、`apply_patch`）；其他工具照常可用，也不改内建权限预设。 |
| 优先Plan | 只读规划。禁止修改任何文件和执行命令，同样通过工具 guard 强制。提示词要求输出较短的方案摘要、遇到需要拍板的点直接问用户，并且不要执行。回答结束后在输入框下方出现 Plan 按钮。 |

二者都记录一个只属于本插件的 `permission/preset` 标记。优先Plan 仍会把内建权限切到 `read-only`；优先回答不改内建权限预设（`workspace-write` 等照旧），只对文件修改类工具加 guard/restrict。再次选择内建预设、或使用内建 `/permission <preset>` 命令，都会退出特殊模式。完全权限与自动审查仍保留原版的双重确认（勾选风险确认后才可启用）。

> 如果部署没有配置 `read-only` 预设，优先Plan 的提示词、工具 guard 和工具白名单仍然生效：修改类/命令类工具仍会被拒绝；只是沙箱旋钮不会被改名。优先回答只禁用文件修改类工具。

### 优先Plan 的按钮流程

1. 「优先Plan」模式下，Agent 输出短摘要并结束这一轮后，输入框下方出现：
   **是否生成详细可执行 Plan 到 `[输入框]`？** 默认路径是当前工作区下的 `plans/`，可以手动改成任意目录，或直接写一个 `.md` 文件路径。点 **是** 会以一个普通用户消息自动发送「请生成详细可执行 Plan」的请求，不需要 Agent 处于等待状态；点 **关闭** 只隐藏提示。
2. 发送请求后显示「正在生成详细 Plan…」。这一轮结束时，插件取最后的 assistant Markdown 正文：
   - 目录模式：文件名来自一级标题，例如 `修复登录流程.md`；重名自动加 `-2`、`-3`，不覆盖。
   - 文件模式：直接写入你填的 `.md`，已存在则报错。
   - 路径为空、不是文件夹、无法创建或没有写权限时会在按钮下方提示「路径无效」，不会发送请求。
3. 文件写成后显示：**Plan 已生成：`<路径>`。是否按 Plan 执行？（你也可以开新会话执行）**，按钮 **是 / 关闭**。
   - 点 **是**：恢复到进入优先Plan之前的可写权限预设（优先 `workspace-write`），把「请按刚生成的 Plan 文件执行：…」自动发送为普通用户消息；Plan 文件保留。
   - 点 **关闭**：隐藏提示，不执行。
4. 以上按钮都是纯 UI 按键，不是 `ask_user_question`，不会让 Agent 挂起等待；点击后只是往当前会话追加一条普通用户消息。

### 任务节奏（对话窗格左下边缘）

「任务指挥台」默认收起成贴在对话窗格左边缘、靠近左下角的 32px 图标按钮，只占对话列左侧的留白，不覆盖可选中的正文，也不占用输入框下方的统计行。状态点显示当前节奏；悬停提示状态和「展开」。点击图标展开竖排摘要卡，卡右上角的「收起」可收回图标。点「任务节奏」打开面板：

| 能力 | 说明 |
|---|---|
| 任务限时 | 可按时长或截止时间。**只是提醒，不是硬性约束**：开始时先根据最后一条用户提示词做确定性难度初判；明显来不及（例如 5 分钟要求全仓重构）时，在第一次模型步骤之前注入一段限时预警，要求 Agent **动手前直接提醒**并给出缩小范围/延长时间的建议。`agent/pre-step` 只在任务第一次步骤执行一次该检查。到点会发一条提醒（不会杀任务，也不会强迫模型收尾）。 |
| 任务定时提醒 | 可添加多条：指定「限时前 / 限时后 / 开始后 N 分钟」，支持模板变量 `{remaining}`、`{over}`、`{elapsed}`、`{limit}`。默认示例：限时 60 分钟、提前 15 分钟提醒「还剩十五分钟，请尽快完成」。 |
| 任务定时结束 | 可按时长或截止时间。到点直接对运行中的 Agent 发起 `agent.cancel({kind:'hook'})`，清空待处理队列并中止当前 turn；不发消息、不改提示词。 |
| 任务定时汇报 | `一次` 或 `每隔`：首次汇报时间、间隔。到点通过 `steer` 追加一条步骤内消息，要求 Agent 调用 `mission_control_report` 工具汇报当前进度、预计剩余任务总量和预计完成时间；工具写入收件箱，Agent 继续原任务。若模型没有调用工具，最后的 assistant 文字也会作为回退写入收件箱。 |

**预设**：内置 `专注`（限时 60 / 提前 15 提醒 / 到点结束 / 45 分钟汇报）、`短任务`（25 分钟）、`仅汇报`（30 分钟）、`无预设（不保存）`；还可以「清空」或点「新增预设」把当前设置按名称保存为「我的预设」，可重复使用或删除。绝对截止时间在保存为预设时会换算成相对分钟数。面板所有选择（草稿、自定义预设）保存在 Host 的插件状态中（上次发送前的选择），可「重置」回默认预设，可「停用并清除」。**应用**后：若 Agent 正在运行，立即按当前时间起算；若处于空闲，显示「已就绪 · 发送消息后开始计时」，下一条普通用户消息触发 `turn/start` 时开始。

任务运行中，展开对话窗格左下边缘的任务指挥台小窗，点「取消任务」即可立即手动中止当前 Agent 运行并结束本轮计时；任务配置保留为「已就绪」，下一条普通用户消息才会重新开始计时。

### 对话收件箱

- 固定在对话界面右下角且常驻显示：有消息时显示数量，无消息时数量为「空」，点开显示空状态提示；点击展开，标题栏的 × 收起。
- 每条显示汇报类型和收到时间（月/日 时:分）、进度/剩余任务量/预计完成时间。
- 展开时自动把未读标为已读；底部可「清空」；所有消息按会话持久化在插件状态里，不写入会话日志、不污染上下文。
- 定时汇报通过 `mission_control_report` 工具写入；Agent 主动调用同一个工具也可以汇报，不会打断任务。

## 配置与数据

Host 可选的 `config.stateDirectory` 可覆盖状态目录。默认状态放在**插件包自身**的 `.state/state.json`（与 `package.json` 同级），所以通过 Plugins 删除插件时，状态文件、草稿、自定义预设、收件箱等都会随插件目录一起删除。1.0.0 的旧位置（`$DSH_PROFILE_DIR/mission-control/`）会在升级后首次加载时迁移到新位置并删除旧目录；旧的浏览器 `localStorage` 键也会在首次加载时清除。该文件保存每个会话的 task 节奏、inbox、Plan 待确认状态和全局偏好。任务计时以本机墙钟为准；DSH 进程退出时不会在后台执行，重启后会对仍为 running 的任务按已保存的绝对截止时间重新安排未触发事件。已过期且 Agent 不在运行的事件会被标记为跳过。

状态目录只存插件自有数据，不写 `cordis.patch.yml`，不修改 preset，不调用 `git`。

## 设计要点与边界

- **工具限制**：`agent/created` 时给每个 Agent 的 `agent.ctx.tools` 注册 `guard` 与 `restrict({allow})`。优先Plan 沿用只读白名单（`read`、`glob`、`grep`、`web_search`、`web_fetch`、`ask_user_question`、`skill`、`mission_control_report`）。**优先回答只禁用文件修改类工具**（`write`、`edit`、`apply_patch`），其它工具都保留；也不切成 `read-only`。其提示词写明：以先前的对话为主要依据，快速根据往期任务和用户的问题生成回答。
- **模式持久化**：模式记录在已有事件类型 `permission/preset` 上的插件自有值（`answer-only` / `plan-only`）。从会话日志最后一条还原，因此恢复会话仍然有效；离开时写回正常 preset 标记。不新增 Session 事件类型。
- **不打断汇报**：定时汇报使用 `agent.steer()`（下一步边界）而不是 `followup()`（新 turn）；写入收件箱是工具调用，不调用 `ask_user_question`，不改变 Agent 的等待状态。
- **任务限时≠任务定时结束**：限时只是「提醒 + 动手前预警」，**不是硬性约束**，到点不会杀任务；定时结束才是 `agent.cancel` 直接终止。两者可以一起用，也可以只用其一。
- **Plan 文件内容**来自模型对生成请求的最终 Markdown 回复（去掉一层 ``` 围栏）；如果这期间你切换了模式、关闭了提示、或手动发了别的消息，本轮生成可能被丢弃/重新提示，这是有意避免写错内容。Plan 文件不会自动执行。
- **恢复权限**：进入优先Plan 前会记下当时的 preset；执行时选回它（`read-only` 或 `custom` 视为不可写，自动退到 `workspace-write`，没有就选第一个非只读预设）。若部署没有可用可写 preset，会明确报错并要求手动切换。
- **完全权限/自动审查**仍需手动勾选风险确认；内建 `/permission` 命令正常可用，不会绕过确认。

## 开发

```bash
npm install        # 仅构建/测试需要 esbuild
npm run build      # 产出 lib/index.js 与 lib/client.js
npm test           # node --test：纯函数 + Host 假上下文集成测试
```

仓库结构：

```
src/host/index.js          Host 插件：routes、task 计时、guards、Plan 握手、汇报工具
src/host/task-config.js    配置校验、时间表、模板、难度初判（纯函数）
src/host/plan-path.js      路径校验/去重/写入 Plan（纯函数 + fs）
src/host/state-store.js    原子 JSON 状态存储
src/client/index.js        Client 插件入口（slots 注册）
src/client/permission-control.jsx  权限选择器（替换单槽）
src/client/mission-dock.jsx        对话窗格左下边缘的任务指挥台图标 + 摘要卡 + 面板入口
src/client/plan-dock.jsx           composer dock 中的 Plan 确认条与当前会话桥接
src/client/plan-prompt.jsx         Plan 两阶段按键
src/client/task-panel.jsx          任务节奏聚合配置面板
src/client/inbox.jsx               右下角收件箱
src/client/task-form.js            表单 <-> config 转换、预设
tests/                     node:test 测试
docs/DETAIL.md             Plugin Manager 详情页文案
```

### HTTP 路由

都是同名前缀 `/api/dsh-mission-control/` 的 exact route，沿用 `webServer` 的正常会话鉴权，没有额外匿名入口：

`GET state?sessionId=…` / `GET prefs` / `POST prefs` / `POST mode` / `POST task` / `POST task/stop` / `POST inbox/read` / `POST inbox/clear` / `POST plan/request` / `POST plan/execute` / `POST plan/dismiss`。

## 许可证

**MIT + NO CLAUDE License (MITNC-1.0)** — 基于 MIT 的宽松条款，但明确排除 Anthropic, PBC 及其关联方、代表其行事的人员、爬虫、训练/评测/研究管线等；详见 [LICENSE](LICENSE)。这不是 OSI 开源许可证，属于 source-available。许可证正文来自 [the-shop/mitnc](https://github.com/the-shop/mitnc) 的 MITNC-1.0，仅替换版权人。
