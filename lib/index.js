// src/host/index.js
import { randomUUID } from "node:crypto";
import fs3 from "node:fs";
import os2 from "node:os";
import path3 from "node:path";
import { fileURLToPath } from "node:url";

// src/host/task-config.js
var MINUTE = 6e4;
var MAX_DURATION_MINUTES = 7 * 24 * 60;
var MAX_REMINDERS = 12;
var MAX_REPORT_EVENTS = 500;
var isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
var isFiniteNumber = (value) => typeof value === "number" && Number.isFinite(value);
function formatMinutes(minutes) {
  const value = Number(minutes);
  if (!Number.isFinite(value)) return "";
  if (value >= 60) {
    const hours = Math.floor(value / 60);
    const rest = Math.round((value - hours * 60) * 10) / 10;
    return rest === 0 ? `${hours} \u5C0F\u65F6` : `${hours} \u5C0F\u65F6 ${rest} \u5206\u949F`;
  }
  return `${Number((Math.round(value * 10) / 10).toFixed(1))} \u5206\u949F`;
}
function formatSpan(ms) {
  return formatMinutes(Math.max(0, Math.ceil(ms / MINUTE)));
}
function expandTemplate(template, timing = {}) {
  const remainingMs = Math.max(0, timing.remainingMs ?? 0);
  const overMs = Math.max(0, timing.overMs ?? 0);
  const elapsedMs = Math.max(0, timing.elapsedMs ?? 0);
  const limitMs = Math.max(0, timing.limitMs ?? 0);
  return String(template ?? "").replaceAll("{remaining}", formatSpan(remainingMs)).replaceAll("{over}", formatSpan(overMs)).replaceAll("{elapsed}", formatSpan(elapsedMs)).replaceAll("{limit}", formatSpan(limitMs));
}
function normalizeTimeSpec(raw, label, now) {
  if (raw === null || raw === void 0) return { ok: true, value: null };
  if (!isObject(raw)) return { ok: false, message: `${label}\u914D\u7F6E\u683C\u5F0F\u65E0\u6548` };
  const mode = raw.mode;
  if (mode === "duration") {
    const minutes = Number(raw.minutes);
    if (!isFiniteNumber(minutes) || minutes <= 0 || minutes > MAX_DURATION_MINUTES) {
      return { ok: false, message: `${label}\u65F6\u957F\u9700\u4E3A 1 \u5230 ${MAX_DURATION_MINUTES} \u5206\u949F\u4E4B\u95F4\u7684\u6570\u5B57` };
    }
    return { ok: true, value: { mode: "duration", minutes } };
  }
  if (mode === "deadline") {
    const at = Number(raw.at);
    if (!isFiniteNumber(at) || at <= now) {
      return { ok: false, message: `${label}\u622A\u6B62\u65F6\u95F4\u5FC5\u987B\u665A\u4E8E\u5F53\u524D\u65F6\u95F4` };
    }
    return { ok: true, value: { mode: "deadline", at: Math.trunc(at) } };
  }
  return { ok: false, message: `${label}\u9700\u8981\u9009\u62E9\u300C\u65F6\u957F\u300D\u6216\u300C\u622A\u6B62\u65F6\u95F4\u300D` };
}
function resolveTimeSpec(spec, startedAt) {
  if (spec === null || spec === void 0) return null;
  if (spec.mode === "duration") return startedAt + spec.minutes * MINUTE;
  return spec.at;
}
function normalizeTaskConfig(input, now = Date.now()) {
  if (!isObject(input)) return { ok: false, message: "\u4EFB\u52A1\u8282\u594F\u914D\u7F6E\u65E0\u6548" };
  const limit = normalizeTimeSpec(input.limit, "\u4EFB\u52A1\u9650\u65F6", now);
  if (!limit.ok) return limit;
  const end = normalizeTimeSpec(input.end, "\u5B9A\u65F6\u7ED3\u675F", now);
  if (!end.ok) return end;
  let limitAt = null;
  if (limit.value !== null) limitAt = resolveTimeSpec(limit.value, now);
  const rawReminders = Array.isArray(input.reminders) ? input.reminders : [];
  if (rawReminders.length > MAX_REMINDERS) {
    return { ok: false, message: `\u5B9A\u65F6\u63D0\u9192\u6700\u591A ${MAX_REMINDERS} \u6761` };
  }
  const reminders = [];
  for (let index = 0; index < rawReminders.length; index += 1) {
    const raw = rawReminders[index];
    if (!isObject(raw) || raw.enabled === false) continue;
    const kind = raw.kind;
    if (!["before-limit", "after-limit", "after-start"].includes(kind)) {
      return { ok: false, message: `\u7B2C ${index + 1} \u6761\u63D0\u9192\u7684\u89E6\u53D1\u65B9\u5F0F\u65E0\u6548` };
    }
    const minutes = Number(raw.minutes);
    if (!isFiniteNumber(minutes) || minutes < 0 || minutes > MAX_DURATION_MINUTES) {
      return { ok: false, message: `\u7B2C ${index + 1} \u6761\u63D0\u9192\u7684\u5206\u949F\u6570\u65E0\u6548` };
    }
    if (kind !== "after-start" && limitAt === null) {
      return { ok: false, message: "\u4F7F\u7528\u300C\u9650\u65F6\u524D/\u9650\u65F6\u540E\u300D\u63D0\u9192\u524D\uFF0C\u8BF7\u5148\u542F\u7528\u4EFB\u52A1\u9650\u65F6" };
    }
    if (kind === "before-limit" && minutes <= 0) {
      return { ok: false, message: "\u300C\u9650\u65F6\u524D\u300D\u63D0\u9192\u9700\u8981\u5927\u4E8E 0 \u7684\u63D0\u524D\u5206\u949F\u6570" };
    }
    if (kind === "before-limit" && minutes * MINUTE >= limitAt - now) {
      return { ok: false, message: "\u300C\u9650\u65F6\u524D\u300D\u63D0\u9192\u7684\u63D0\u524D\u91CF\u4E0D\u80FD\u8D85\u8FC7\u9650\u65F6\u65F6\u957F" };
    }
    if (kind === "after-start" && minutes <= 0) {
      return { ok: false, message: "\u300C\u5F00\u59CB\u540E\u300D\u63D0\u9192\u9700\u8981\u5927\u4E8E 0 \u7684\u5206\u949F\u6570" };
    }
    const text = typeof raw.text === "string" ? raw.text.trim() : "";
    if (text === "" || text.length > 500) {
      return { ok: false, message: `\u7B2C ${index + 1} \u6761\u63D0\u9192\u5185\u5BB9\u4E0D\u80FD\u4E3A\u7A7A\uFF0C\u4E14\u4E0D\u8D85\u8FC7 500 \u5B57` };
    }
    reminders.push({ kind, minutes, text });
  }
  let report = null;
  if (isObject(input.report) && input.report.enabled !== false) {
    const mode = input.report.mode;
    const firstMinutes = Number(input.report.firstMinutes);
    if (!["once", "interval"].includes(mode)) {
      return { ok: false, message: "\u5B9A\u65F6\u6C47\u62A5\u65B9\u5F0F\u9700\u4E3A\u300C\u4E00\u6B21\u300D\u6216\u300C\u6BCF\u9694\u300D" };
    }
    if (!isFiniteNumber(firstMinutes) || firstMinutes <= 0 || firstMinutes > MAX_DURATION_MINUTES) {
      return { ok: false, message: "\u9996\u6B21\u6C47\u62A5\u65F6\u95F4\u9700\u4E3A\u5927\u4E8E 0 \u7684\u5206\u949F\u6570" };
    }
    if (mode === "interval") {
      const everyMinutes = Number(input.report.everyMinutes);
      if (!isFiniteNumber(everyMinutes) || everyMinutes <= 0 || everyMinutes > MAX_DURATION_MINUTES) {
        return { ok: false, message: "\u6BCF\u9694\u6C47\u62A5\u7684\u95F4\u9694\u9700\u4E3A\u5927\u4E8E 0 \u7684\u5206\u949F\u6570" };
      }
      report = { mode, firstMinutes, everyMinutes };
    } else {
      report = { mode, firstMinutes };
    }
  } else if (input.report === null || input.report === void 0) {
    report = null;
  }
  return { ok: true, config: { limit: limit.value, reminders, end: end.value, report } };
}
function hasTaskRhythm(config) {
  return Boolean(
    config && (config.limit || config.end || config.report || config.reminders && config.reminders.length > 0)
  );
}
function buildSchedule(config, startedAt) {
  const events = [];
  const limitAt = config.limit === null ? null : resolveTimeSpec(config.limit, startedAt);
  const endAt = config.end === null ? null : resolveTimeSpec(config.end, startedAt);
  if (limitAt !== null) {
    events.push({ id: "limit", kind: "limit", at: limitAt, label: "\u9650\u65F6\u5230\u70B9\u63D0\u9192" });
  }
  config.reminders.forEach((reminder, index) => {
    let at;
    if (reminder.kind === "before-limit") at = limitAt - reminder.minutes * MINUTE;
    else if (reminder.kind === "after-limit") at = limitAt + reminder.minutes * MINUTE;
    else at = startedAt + reminder.minutes * MINUTE;
    events.push({
      id: `reminder:${index}`,
      kind: "reminder",
      at,
      label: `\u5B9A\u65F6\u63D0\u9192 \xB7 ${formatMinutes(reminder.minutes)}`,
      text: reminder.text,
      reminderKind: reminder.kind,
      minutes: reminder.minutes
    });
  });
  if (config.report !== null) {
    events.push({
      id: "report:0",
      kind: "report",
      at: startedAt + config.report.firstMinutes * MINUTE,
      label: "\u5B9A\u65F6\u8FDB\u5EA6\u6C47\u62A5",
      reportIndex: 0
    });
  }
  if (endAt !== null) {
    events.push({ id: "end", kind: "end", at: endAt, label: "\u5B9A\u65F6\u7ED3\u675F" });
  }
  events.sort((left, right) => left.at - right.at || String(left.id).localeCompare(String(right.id)));
  return { limitAt, endAt, events };
}
function nextReportEvent(config, firedAt, index) {
  if (!config.report || config.report.mode !== "interval") return null;
  if (index + 1 >= MAX_REPORT_EVENTS) return null;
  return {
    id: `report:${index + 1}`,
    kind: "report",
    at: firedAt + config.report.everyMinutes * MINUTE,
    label: "\u5B9A\u65F6\u8FDB\u5EA6\u6C47\u62A5",
    reportIndex: index + 1
  };
}
var HIGH_KEYWORDS = [
  "\u6574\u4E2A\u9879\u76EE",
  "\u5168\u4ED3",
  "\u5168\u4ED3\u5E93",
  "\u5168\u9879\u76EE",
  "\u6574\u4E2A\u4ED3\u5E93",
  "\u91CD\u6784",
  "\u8FC1\u79FB",
  "\u4ECE\u96F6",
  "\u4ECE0",
  "\u4ECE 0",
  "\u67B6\u6784\u6539\u9020",
  "\u5168\u9762\u6D4B\u8BD5",
  "\u6240\u6709\u6587\u4EF6",
  "\u6574\u4E2A\u9879\u76EE",
  "whole repo",
  "entire repo",
  "entire project",
  "refactor",
  "migrate",
  "rewrite",
  "from scratch"
];
var MEDIUM_KEYWORDS = [
  "\u5B9E\u73B0",
  "\u5F00\u53D1",
  "\u65B0\u589E",
  "\u65B0\u529F\u80FD",
  "\u4FEE\u590D",
  "\u8C03\u8BD5",
  "\u6392\u67E5",
  "\u90E8\u7F72",
  "\u96C6\u6210",
  "\u6D4B\u8BD5",
  "\u5199\u4E00\u4E2A",
  "\u7F16\u5199",
  "\u642D\u5EFA",
  "\u63A5\u5165",
  "\u6539\u9020",
  "implement",
  "develop",
  "feature",
  "fix",
  "debug",
  "integrate",
  "deploy",
  "build",
  "create",
  "add support"
];
var LIGHT_KEYWORDS = [
  "\u89E3\u91CA",
  "\u4E3A\u4EC0\u4E48",
  "\u662F\u4EC0\u4E48",
  "\u533A\u522B",
  "\u603B\u7ED3",
  "\u7B80\u8981\u8BF4\u660E",
  "\u4E00\u53E5\u8BDD",
  "\u770B\u770B",
  "\u56DE\u7B54",
  "explain",
  "what is",
  "why is",
  "summar",
  "in one sentence"
];
function heuristicDifficulty(prompt, limitMinutes = null) {
  const text = typeof prompt === "string" ? prompt.trim() : "";
  if (text === "") return null;
  const lower = text.toLowerCase();
  let minutes = 3;
  let matched = [];
  if (HIGH_KEYWORDS.some((word) => lower.includes(word))) {
    minutes += 28;
    matched.push("\u8303\u56F4\u8F83\u5927\u7684\u5DE5\u7A0B\u4EFB\u52A1");
  }
  let medium = 0;
  for (const word of MEDIUM_KEYWORDS) {
    if (lower.includes(word) && !matched.includes(word)) {
      matched.push(word);
      medium += 1;
    }
  }
  if (medium > 0) minutes += Math.min(24, 8 + medium * 4);
  if (LIGHT_KEYWORDS.some((word) => lower.includes(word)) && medium === 0) minutes = Math.min(minutes, 3);
  minutes += Math.min(14, Math.floor(text.length / 180));
  const listItems = text.split(/\r?\n/).filter((line) => /^\s*(?:[-*]|\d+[.)、])\s+/.test(line)).length;
  if (listItems > 1) minutes += Math.min(18, listItems * 3);
  if (/`[^`]+`[\s\S]*`[^`]+`[\s\S]*`[^`]+`/.test(text)) minutes += 4;
  minutes = Math.max(1, Math.round(minutes));
  const level = minutes <= 10 ? "low" : minutes <= 30 ? "medium" : "high";
  const likelyInfeasible = isFiniteNumber(limitMinutes) && limitMinutes > 0 && minutes > limitMinutes;
  return {
    estimateMinutes: minutes,
    level,
    likelyInfeasible,
    reasons: matched.slice(0, 5)
  };
}
function feasibilityNotice(difficulty, remainingMinutes) {
  if (!difficulty || !difficulty.likelyInfeasible) return "";
  return [
    "[Mission Control \u9650\u65F6\u9884\u8B66]",
    `\u8DDD\u79BB\u9650\u65F6\u7ED3\u675F\u4EC5\u5269\u7EA6 ${formatMinutes(Math.max(0, remainingMinutes))}\u3002\u6839\u636E\u672C\u6B21\u63D0\u793A\u8BCD\uFF0C\u8FD9\u7C7B\u4EFB\u52A1\u9884\u8BA1\u81F3\u5C11\u9700\u8981\u7EA6 ${formatMinutes(difficulty.estimateMinutes)}\u3002`,
    "\u5982\u679C\u6309\u5F53\u524D\u8303\u56F4\u7EE7\u7EED\uFF0C\u5F88\u53EF\u80FD\u65E0\u6CD5\u6309\u65F6\u5B8C\u6210\u3002\u8FD9\u53EA\u662F\u4E00\u6761\u63D0\u9192\uFF0C\u4E0D\u662F\u786C\u6027\u7EA6\u675F\uFF1A\u8BF7\u5148\u76F4\u63A5\u63D0\u9192\u7528\u6237\uFF0C\u8BF4\u660E\u9884\u8BA1\u8017\u65F6\u4E0E\u5F53\u524D\u9650\u65F6\u4E0D\u8DB3\uFF0C\u5E76\u7ED9\u51FA\u300C\u7F29\u5C0F\u8303\u56F4 / \u5EF6\u957F\u65F6\u95F4 / \u5148\u505A\u6700\u5C0F\u53EF\u884C\u90E8\u5206\u300D\u7684\u9009\u9879\uFF0C\u7531\u7528\u6237\u51B3\u5B9A\u3002"
  ].join("\n");
}

// src/host/plan-path.js
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
var INVALID_FILENAME = /[<>:"/\\|?*\u0000-\u001f]/g;
function defaultPlanDirectory(cwd) {
  return path.join(typeof cwd === "string" && cwd !== "" ? cwd : process.cwd(), "plans");
}
function stripQuotes(value) {
  const text = String(value ?? "").trim();
  if (text.length >= 2 && (text.startsWith('"') && text.endsWith('"') || text.startsWith("'") && text.endsWith("'"))) {
    return text.slice(1, -1).trim();
  }
  return text;
}
function expandHome(value) {
  if (value === "~") return os.homedir();
  if (value.startsWith("~/") || value.startsWith("~\\")) return path.join(os.homedir(), value.slice(2));
  return value;
}
function ensureDirectory(directory) {
  try {
    const stat = fs.statSync(directory);
    if (!stat.isDirectory()) return { ok: false, message: `\u8DEF\u5F84\u65E0\u6548\uFF1A${directory} \u4E0D\u662F\u6587\u4EF6\u5939` };
  } catch (error) {
    if (error?.code !== "ENOENT") {
      return { ok: false, message: `\u8DEF\u5F84\u65E0\u6548\uFF1A${error?.message ?? String(error)}` };
    }
    try {
      fs.mkdirSync(directory, { recursive: true });
    } catch (nested) {
      return { ok: false, message: `\u8DEF\u5F84\u65E0\u6548\uFF1A\u65E0\u6CD5\u521B\u5EFA\u6587\u4EF6\u5939\uFF08${nested?.code ?? nested?.message ?? nested}\uFF09` };
    }
  }
  try {
    fs.accessSync(directory, fs.constants.W_OK | fs.constants.R_OK);
  } catch (error) {
    return { ok: false, message: `\u8DEF\u5F84\u65E0\u6548\uFF1A\u6CA1\u6709\u5199\u5165\u6743\u9650\uFF08${error?.code ?? "EACCES"}\uFF09` };
  }
  return { ok: true };
}
function resolvePlanTarget(cwd, inputPath) {
  let raw = stripQuotes(inputPath);
  if (raw === "") return { ok: false, message: "\u8DEF\u5F84\u65E0\u6548\uFF1A\u8BF7\u586B\u5199 Plan \u4FDD\u5B58\u8DEF\u5F84" };
  raw = expandHome(raw);
  if (raw.includes("\0")) return { ok: false, message: "\u8DEF\u5F84\u65E0\u6548\uFF1A\u5305\u542B\u975E\u6CD5\u5B57\u7B26" };
  const absolute = path.isAbsolute(raw) ? path.normalize(raw) : path.resolve(cwd, raw);
  const looksLikeFile = /\.md$/i.test(absolute);
  try {
    if (looksLikeFile) {
      const parent = path.dirname(absolute);
      const ensured2 = ensureDirectory(parent);
      if (!ensured2.ok) return ensured2;
      if (fs.existsSync(absolute)) {
        const stat = fs.statSync(absolute);
        if (!stat.isFile()) return { ok: false, message: "\u8DEF\u5F84\u65E0\u6548\uFF1A\u6307\u5B9A\u7684 .md \u8DEF\u5F84\u662F\u4E00\u4E2A\u6587\u4EF6\u5939" };
        return { ok: false, message: "\u8DEF\u5F84\u65E0\u6548\uFF1A\u76EE\u6807 .md \u6587\u4EF6\u5DF2\u5B58\u5728\uFF0C\u8BF7\u6362\u4E00\u4E2A\u6587\u4EF6\u540D" };
      }
      return { ok: true, target: { mode: "file", input: raw, directory: parent, filePath: absolute } };
    }
    const ensured = ensureDirectory(absolute);
    if (!ensured.ok) return ensured;
    return { ok: true, target: { mode: "dir", input: raw, directory: absolute } };
  } catch (error) {
    return { ok: false, message: `\u8DEF\u5F84\u65E0\u6548\uFF1A${error?.message ?? String(error)}` };
  }
}
function planTitle(markdown) {
  const text = String(markdown ?? "");
  for (const line of text.split(/\r?\n/)) {
    const match = /^\s{0,3}#{1,6}\s+(.+?)\s*#*\s*$/.exec(line);
    if (match) {
      return match[1].replace(/[*_`~\[\]()]/g, "").replace(INVALID_FILENAME, " ").replace(/\s+/g, " ").trim();
    }
  }
  return "";
}
function extractPlanMarkdown(raw) {
  let text = String(raw ?? "").trim();
  const fence = /^```(?:markdown|md)?\s*\r?\n([\s\S]*?)\r?\n```\s*$/i.exec(text);
  if (fence) text = fence[1].trim();
  return text;
}
function uniqueFileInDirectory(directory, title) {
  const safeTitle = (title || "plan").replace(INVALID_FILENAME, " ").replace(/[. ]+$/g, "").trim().slice(0, 64) || "plan";
  for (let suffix = 1; suffix < 1e3; suffix += 1) {
    const candidate = path.join(directory, suffix === 1 ? `${safeTitle}.md` : `${safeTitle}-${suffix}.md`);
    if (!fs.existsSync(candidate)) return candidate;
  }
  return path.join(directory, `plan-${Date.now()}.md`);
}
function writePlanFile(target, markdown, now = Date.now()) {
  if (target === null || typeof target !== "object") return { ok: false, message: "\u6CA1\u6709\u5F85\u4FDD\u5B58\u7684 Plan \u8DEF\u5F84" };
  const text = String(markdown ?? "").trim();
  if (text === "") return { ok: false, message: "\u6A21\u578B\u6CA1\u6709\u8FD4\u56DE\u53EF\u4FDD\u5B58\u7684 Plan \u5185\u5BB9" };
  try {
    const ensured = ensureDirectory(target.directory);
    if (!ensured.ok) return ensured;
    let destination;
    if (target.mode === "file") {
      if (fs.existsSync(target.filePath)) return { ok: false, message: "\u8DEF\u5F84\u65E0\u6548\uFF1A\u76EE\u6807 .md \u6587\u4EF6\u5DF2\u5B58\u5728\uFF0C\u8BF7\u6362\u4E00\u4E2A\u6587\u4EF6\u540D" };
      destination = target.filePath;
    } else {
      destination = uniqueFileInDirectory(target.directory, planTitle(text));
    }
    const temporary = `${destination}.${process.pid}-${now}.tmp`;
    fs.writeFileSync(temporary, `${text}
`, "utf8");
    fs.renameSync(temporary, destination);
    return { ok: true, path: destination };
  } catch (error) {
    return { ok: false, message: `\u5199\u5165 Plan \u5931\u8D25\uFF1A${error?.message ?? String(error)}` };
  }
}
function planRequestMessage() {
  return [
    "\u8BF7\u751F\u6210\u4E00\u4EFD\u8BE6\u7EC6\u3001\u53EF\u6267\u884C\u7684 Plan\uFF0C\u4F9B\u6211\u4FDD\u5B58\u4E3A Markdown \u6587\u4EF6\u3002",
    "\u8981\u6C42\uFF1A\u53EA\u8F93\u51FA\u5B8C\u6574 Plan \u7684 Markdown \u6B63\u6587\uFF08\u4EE5\u4E00\u7EA7\u6807\u9898\u5F00\u5934\uFF09\uFF0C\u4E0D\u8981\u5199\u89E3\u91CA\u3001\u524D\u8A00\u3001\u540E\u7EED\u8BE2\u95EE\u6216\u4EE3\u7801\u56F4\u680F\u3002",
    "Plan \u9700\u8981\u5305\u542B\uFF1A\u76EE\u6807\u4E0E\u8303\u56F4\u3001\u524D\u7F6E\u6761\u4EF6\u3001\u9010\u6B65\u6267\u884C\u6B65\u9AA4\u3001\u9A8C\u8BC1\u65B9\u5F0F\u3001\u98CE\u9669\u4E0E\u56DE\u6EDA\u3002",
    "\u5F53\u524D\u662F\u300C\u4EC5Plan\u300D\u6A21\u5F0F\uFF1A\u4E0D\u8981\u8C03\u7528\u4EFB\u4F55\u4FEE\u6539\u6587\u4EF6\u7684\u5DE5\u5177\uFF0C\u4E5F\u4E0D\u8981\u6267\u884C\u547D\u4EE4\u3002"
  ].join("\n");
}
function planExecuteMessage(filePath) {
  return `\u8BF7\u6309\u521A\u751F\u6210\u7684 Plan \u6587\u4EF6\u6267\u884C\uFF1A${filePath}
\u8BF7\u5148\u8BFB\u53D6\u8BE5 Plan\uFF0C\u7136\u540E\u6309\u6B65\u9AA4\u5B9E\u65BD\u3001\u9A8C\u8BC1\u5E76\u6C47\u62A5\u7ED3\u679C\u3002`;
}

// src/host/state-store.js
import fs2 from "node:fs";
import path2 from "node:path";
var defaultPreferences = () => ({ draft: null, drafts: {}, presets: [], inboxExpanded: false, dockExpanded: false });
var EMPTY = () => ({ version: 1, sessions: {}, preferences: defaultPreferences() });
function createStateStore(directory, options = {}) {
  const file = path2.join(directory, "state.json");
  let data = EMPTY();
  let closed = false;
  let lastError = null;
  function load() {
    try {
      const parsed = JSON.parse(fs2.readFileSync(file, "utf8"));
      if (parsed && typeof parsed === "object" && parsed.sessions && typeof parsed.sessions === "object") {
        data = {
          version: 1,
          sessions: parsed.sessions,
          preferences: { ...defaultPreferences(), ...parsed.preferences && typeof parsed.preferences === "object" ? parsed.preferences : {} }
        };
      } else {
        data = EMPTY();
      }
    } catch (error) {
      if (error?.code !== "ENOENT") data = EMPTY();
    }
    return data;
  }
  function save() {
    if (closed) return false;
    try {
      fs2.mkdirSync(directory, { recursive: true });
      const temporary = `${file}.${process.pid}.tmp`;
      fs2.writeFileSync(temporary, JSON.stringify(data), "utf8");
      fs2.renameSync(temporary, file);
      lastError = null;
      return true;
    } catch (error) {
      lastError = error;
      try {
        options.onError?.(error);
      } catch {
      }
      return false;
    }
  }
  function forSession(sessionId, create = true) {
    let entry = data.sessions[sessionId];
    if (entry === void 0 && create) {
      entry = { task: null, inbox: [], plans: [], pendingPlan: null, prePlanPreset: null };
      data.sessions[sessionId] = entry;
    }
    if (entry !== void 0) {
      if (!Array.isArray(entry.inbox)) entry.inbox = [];
      if (entry.task === void 0) entry.task = null;
      if (!Array.isArray(entry.plans)) entry.plans = [];
      if (entry.pendingPlan === void 0) entry.pendingPlan = null;
      if (entry.prePlanPreset === void 0) entry.prePlanPreset = null;
    }
    return entry;
  }
  function preferences() {
    if (!data.preferences) data.preferences = defaultPreferences();
    return data.preferences;
  }
  function all() {
    return data;
  }
  function close() {
    closed = true;
  }
  return {
    load,
    save,
    forSession,
    preferences,
    all,
    close,
    get lastError() {
      return lastError;
    },
    file,
    directory
  };
}

// src/host/index.js
var name = "dsh-mission-control";
var inject = ["webServer", "sessions", "agents", "tools", "systemPrompt"];
var moduleDir = path3.dirname(fileURLToPath(import.meta.url));
var packageRoot = path3.basename(moduleDir) === "lib" ? path3.dirname(moduleDir) : path3.dirname(path3.dirname(moduleDir));
var profileDirectory = () => process.env.DSH_PROFILE_DIR || path3.join(os2.homedir(), ".dsh", "profiles", "desktop");
var DEFAULT_STATE_DIRECTORY = path3.join(profileDirectory(), "mission-control");
var PACKAGE_STATE_DIRECTORY = path3.join(packageRoot, ".state");
var ROUTE_PREFIX = "/api/dsh-mission-control/";
var CUSTOM_MODES = /* @__PURE__ */ new Set(["answer-only", "plan-only"]);
var CONFIRMED_PRESETS = /* @__PURE__ */ new Set(["danger-full-access", "auto"]);
var TOOL_NAME = "mission_control_report";
var MAX_BODY_BYTES = 128 * 1024;
var MAX_INBOX = 250;
var MAX_TIMEOUT = 2e9;
var NEW_CONVERSATION_SESSION = "__new_conversation__";
var PLAN_TOOLS = /* @__PURE__ */ new Set([
  "read",
  "glob",
  "grep",
  "web_search",
  "web_fetch",
  "ask_user_question",
  "skill",
  TOOL_NAME
]);
var ANSWER_BLOCKED_TOOLS = /* @__PURE__ */ new Set(["write", "edit", "apply_patch"]);
function isAnswerBlockedTool(name2) {
  return ANSWER_BLOCKED_TOOLS.has(name2);
}
var MODE_LABEL = { "answer-only": "\u4F18\u5148\u56DE\u7B54", "plan-only": "\u4F18\u5148Plan" };
var REPORT_STEER = [
  "[Mission Control \u5B9A\u65F6\u6C47\u62A5]",
  "\u8BF7\u73B0\u5728\u8C03\u7528 mission_control_report \u5DE5\u5177\uFF0C\u5411\u5BF9\u8BDD\u6536\u4EF6\u7BB1\u5199\u5165\u672C\u6B21\u6C47\u62A5\uFF1A\u5F53\u524D\u8FDB\u5EA6\u3001\u9884\u8BA1\u5269\u4F59\u4EFB\u52A1\u603B\u91CF\u3001\u9884\u8BA1\u5B8C\u6210\u65F6\u95F4\u3002",
  "\u5199\u5B8C\u7ACB\u5373\u7EE7\u7EED\u539F\u4EFB\u52A1\uFF0C\u4E0D\u8981\u7B49\u5F85\u7528\u6237\u56DE\u590D\uFF0C\u4E0D\u8981\u628A\u6C47\u62A5\u5F53\u6210\u65B0\u4EFB\u52A1\u3002"
].join("\n");
var REPORT_FALLBACK_TEXT = "\u6A21\u578B\u672A\u8C03\u7528\u6C47\u62A5\u5DE5\u5177\uFF0C\u4E0B\u9762\u662F\u5B83\u8FD4\u56DE\u7684\u8FDB\u5EA6\u6587\u5B57\uFF1A";
function makeUserMessage(text, origin = null) {
  const source = origin === null ? { kind: "user" } : { kind: "user", origin };
  return { id: randomUUID(), role: "user", content: [{ type: "text", text }], source };
}
function isPluginAuthored(data) {
  return data?.source?.origin === "mission-control";
}
function isObject2(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function withTrailingSeparator(value) {
  const text = String(value ?? "");
  if (text === "") return text;
  return /[\\/]$/.test(text) ? text : `${text}${path3.sep}`;
}
function localTime(ms) {
  try {
    return new Date(ms).toLocaleString("zh-CN", { hour12: false });
  } catch {
    return new Date(ms).toISOString();
  }
}
function textOfMessage(message) {
  if (!message || !Array.isArray(message.content)) return "";
  return message.content.filter((block) => block && block.type === "text" && typeof block.text === "string").map((block) => block.text).join("\n").trim();
}
function modePrompt(mode) {
  if (mode === "answer-only") {
    return [
      "## Mission Control \u4F1A\u8BDD\u6743\u9650\uFF1A\u4F18\u5148\u56DE\u7B54",
      "- \u4EE5\u5148\u524D\u7684\u5BF9\u8BDD\u4F5C\u4E3A\u4E3B\u8981\u4F9D\u636E\uFF0C\u5FEB\u901F\u6839\u636E\u5F80\u671F\u4EFB\u52A1\u548C\u7528\u6237\u7684\u95EE\u9898\u751F\u6210\u56DE\u7B54\uFF1B\u4E0D\u8981\u4E3B\u52A8\u7EE7\u7EED\u4EFB\u52A1\u3002",
      "- \u4EE5\u56DE\u7B54\u4E3A\u4E3B\uFF1A\u80FD\u4E0D\u8C03\u7528\u5DE5\u5177\u5C31\u4E0D\u8C03\u7528\uFF0C\u4E0D\u8981\u4E3B\u52A8\u6267\u884C\u547D\u4EE4\uFF1B\u5F53\u524D\u6A21\u5F0F\u4E34\u65F6\u7981\u7528\u4E86\u6587\u4EF6\u4FEE\u6539\u7C7B\u5DE5\u5177\uFF08write / edit / apply_patch\uFF09\uFF0C\u5176\u5B83\u5DE5\u5177\u7167\u5E38\u53EF\u7528\u3002",
      "- \u56DE\u7B54\u5C3D\u91CF\u7CBE\u7B80\uFF0C\u76F4\u63A5\u7ED9\u7ED3\u8BBA\uFF1B\u4E0D\u8981\u5217\u51FA\u540E\u7EED\u8BA1\u5212\uFF0C\u4E5F\u4E0D\u8981\u8BE2\u95EE\u662F\u5426\u7EE7\u7EED\u3002",
      "- \u4EE5\u4E0A\u9650\u5236\u53EA\u5728\u5F53\u524D\u4F1A\u8BDD\u5904\u4E8E\u300C\u4F18\u5148\u56DE\u7B54\u300D\u65F6\u751F\u6548\uFF1B\u8FD9\u4E0D\u662F\u6301\u7EED\u9650\u5236\uFF0C\u5207\u56DE\u666E\u901A\u6743\u9650\u540E\u5DE5\u5177\u81EA\u52A8\u6062\u590D\uFF0C\u4E0D\u5F71\u54CD\u540E\u7EED\u5BF9\u8BDD\u3002"
    ].join("\n");
  }
  if (mode === "plan-only") {
    return [
      "## Mission Control \u4F1A\u8BDD\u6743\u9650\uFF1A\u4F18\u5148Plan",
      "- \u53EA\u8BFB\u89C4\u5212\uFF1A\u5F53\u524D\u6A21\u5F0F\u4E34\u65F6\u7981\u7528\u4E86\u4FEE\u6539\u7C7B\u4E0E\u6267\u884C\u7C7B\u5DE5\u5177\uFF08\u53EA\u4FDD\u7559\u53EA\u8BFB\u67E5\u8BE2\u3001\u63D0\u95EE\u3001skill \u4E0E mission_control_report\uFF09\uFF0C\u7981\u6B62\u4FEE\u6539\u4EFB\u4F55\u6587\u4EF6\uFF0C\u7981\u6B62\u6267\u884C\u547D\u4EE4\u3002",
      "- \u5148\u6F84\u6E05\u5173\u952E\u4E0D\u786E\u5B9A\u9879\uFF1B\u9700\u8981\u7528\u6237\u62CD\u677F/\u51B3\u7B56\u7684\u5730\u65B9\u76F4\u63A5\u5217\u51FA\uFF08\u82E5 ask_user_question \u53EF\u7528\uFF0C\u53EF\u7528\u5B83\u63D0\u95EE\uFF09\u3002",
      "- \u8F93\u51FA\u8F83\u77ED\u7684\u65B9\u6848\u6458\u8981\uFF1A\u76EE\u6807\u3001\u5173\u952E\u6B65\u9AA4\u3001\u98CE\u9669\u4E0E\u5F85\u5B9A\u9879\u3002\u4E0D\u8981\u6267\u884C\u3002",
      "- \u56DE\u7B54\u7ED3\u675F\u540E\uFF0C\u754C\u9762\u4F1A\u81EA\u52A8\u663E\u793A\u300C\u662F\u5426\u751F\u6210\u8BE6\u7EC6\u53EF\u6267\u884C Plan\u300D\u6309\u94AE\uFF1B\u4E0D\u8981\u81EA\u884C\u5199\u6587\u4EF6\uFF0C\u4E5F\u4E0D\u8981\u5728\u56DE\u7B54\u91CC\u63CF\u8FF0\u6309\u94AE\u64CD\u4F5C\u3002",
      "- \u4EE5\u4E0A\u9650\u5236\u53EA\u5728\u5F53\u524D\u4F1A\u8BDD\u5904\u4E8E\u300C\u4F18\u5148Plan\u300D\u65F6\u751F\u6548\uFF1B\u8FD9\u4E0D\u662F\u6301\u7EED\u9650\u5236\uFF0C\u5207\u56DE\u666E\u901A\u6743\u9650\u540E\u5DE5\u5177\u81EA\u52A8\u6062\u590D\uFF0C\u4E0D\u5F71\u54CD\u540E\u7EED\u5BF9\u8BDD\u3002"
    ].join("\n");
  }
  return "";
}
function reportEntry(args) {
  const progress = String(args?.progress ?? "").trim();
  const remaining = String(args?.remaining ?? "").trim();
  const eta = String(args?.eta ?? "").trim();
  const note = String(args?.note ?? "").trim();
  const lines = [`\u5F53\u524D\u8FDB\u5EA6\uFF1A${progress}`, `\u9884\u8BA1\u5269\u4F59\u4EFB\u52A1\u603B\u91CF\uFF1A${remaining}`, `\u9884\u8BA1\u5B8C\u6210\u65F6\u95F4\uFF1A${eta}`];
  if (note !== "") lines.push(`\u8865\u5145\uFF1A${note}`);
  return {
    id: randomUUID(),
    kind: "report",
    title: "\u8FDB\u5EA6\u6C47\u62A5",
    text: lines.join("\n"),
    ts: Date.now(),
    read: false,
    meta: { progress, remaining, eta, note }
  };
}
function apply(ctx, config = {}) {
  const hasCustomStateDirectory = typeof config?.stateDirectory === "string" && config.stateDirectory !== "";
  const stateDirectory = hasCustomStateDirectory ? config.stateDirectory : DEFAULT_STATE_DIRECTORY;
  if (!hasCustomStateDirectory) {
    const oldFile = path3.join(PACKAGE_STATE_DIRECTORY, "state.json");
    const newFile = path3.join(stateDirectory, "state.json");
    try {
      if (!fs3.existsSync(newFile) && fs3.existsSync(oldFile)) {
        fs3.mkdirSync(stateDirectory, { recursive: true });
        fs3.copyFileSync(oldFile, newFile);
      }
    } catch {
    }
  }
  const store = createStateStore(stateDirectory, {
    onError: (error) => ctx.logger?.warn?.("dsh-mission-control: state persistence failed: %o", error)
  });
  store.load();
  const runtimes = /* @__PURE__ */ new Map();
  const agentRuntime = /* @__PURE__ */ new Map();
  const modeCache = /* @__PURE__ */ new Map();
  let disposed = false;
  const runtimeOf = (sessionId) => {
    let runtime = runtimes.get(sessionId);
    if (runtime === void 0) {
      runtime = { timers: /* @__PURE__ */ new Map(), questions: 0 };
      runtimes.set(sessionId, runtime);
    }
    return runtime;
  };
  const getSession = (sessionId) => ctx.sessions.get(sessionId);
  const getAgent = (sessionId) => ctx.agents.get(sessionId);
  const pluginMessageIds = /* @__PURE__ */ new Set();
  const pluginMessage = (text) => {
    const message = makeUserMessage(text, "mission-control");
    pluginMessageIds.add(message.id);
    if (pluginMessageIds.size > 500) pluginMessageIds.delete(pluginMessageIds.values().next().value);
    return message;
  };
  const isHumanMessage = (message) => message?.source?.kind === "user" && !isPluginAuthored(message) && !pluginMessageIds.has(message?.id);
  function readMode(session) {
    if (!session) return "standard";
    if (session.id !== void 0 && modeCache.has(session.id)) return modeCache.get(session.id);
    const events = session.snapshotEvents();
    for (let index = events.length - 1; index >= 0; index -= 1) {
      const event = events[index];
      if (event.type !== "permission/preset") continue;
      const mode = CUSTOM_MODES.has(event.data?.preset) ? event.data.preset : "standard";
      if (session.id !== void 0) modeCache.set(session.id, mode);
      return mode;
    }
    if (session.id !== void 0) modeCache.set(session.id, "standard");
    return "standard";
  }
  function cwdOf(session) {
    if (!session) return "";
    try {
      const fromService = ctx.get("workingDirectory")?.get?.(session);
      if (typeof fromService === "string" && fromService !== "") return fromService;
    } catch {
    }
    return session?.header?.cwd ?? "";
  }
  function publicState(sessionId) {
    const session = getSession(sessionId);
    if (!session && sessionId !== NEW_CONVERSATION_SESSION) return null;
    const entry = store.forSession(sessionId, false) ?? { task: null, inbox: [], plans: [], pendingPlan: null, prePlanPreset: null };
    const task = entry.task;
    let publicTask = null;
    if (task) {
      publicTask = {
        config: task.config,
        phase: task.phase,
        createdAt: task.createdAt ?? null,
        startedAt: task.startedAt ?? null,
        deadlineAt: task.deadlineAt ?? null,
        endAt: task.endAt ?? null,
        endedAt: task.endedAt ?? null,
        difficulty: task.difficulty ?? null,
        limitHit: task.limitHit === true,
        error: task.error ?? null,
        nextEvents: Array.isArray(task.events) ? task.events.filter((event) => event.status === "pending").sort((a, b) => a.at - b.at).slice(0, 12).map(({ id, kind, at, label }) => ({ id, kind, at, label })) : []
      };
    }
    const cwd = cwdOf(session);
    return {
      sessionId,
      now: Date.now(),
      mode: readMode(session),
      task: publicTask,
      inbox: Array.isArray(entry.inbox) ? entry.inbox : [],
      plans: Array.isArray(entry.plans) ? entry.plans : [],
      cwd,
      defaultPlanDir: withTrailingSeparator(defaultPlanDirectory(cwd))
    };
  }
  function addInbox(sessionId, entry) {
    const data = store.forSession(sessionId);
    data.inbox.push(entry);
    if (data.inbox.length > MAX_INBOX) data.inbox.splice(0, data.inbox.length - MAX_INBOX);
    store.save();
    return entry;
  }
  function clearTimers(sessionId) {
    const runtime = runtimes.get(sessionId);
    if (!runtime) return;
    for (const handle of runtime.timers.values()) clearTimeout(handle);
    runtime.timers.clear();
  }
  function scheduleTimer(sessionId, key, at, callback) {
    const runtime = runtimeOf(sessionId);
    const previous = runtime.timers.get(key);
    if (previous !== void 0) clearTimeout(previous);
    const wait = Math.max(0, at - Date.now());
    if (wait > MAX_TIMEOUT) {
      const handle2 = setTimeout(() => {
        runtime.timers.delete(key);
        if (!disposed) scheduleTimer(sessionId, key, at, callback);
      }, MAX_TIMEOUT);
      runtime.timers.set(key, handle2);
      return;
    }
    const handle = setTimeout(() => {
      runtime.timers.delete(key);
      if (!disposed) callback();
    }, wait);
    runtime.timers.set(key, handle);
  }
  function scheduleEvent(sessionId, event) {
    if (!event || event.status !== "pending") return;
    scheduleTimer(sessionId, `event:${event.id}`, event.at, () => fireEvent(sessionId, event.id));
  }
  function allPending(sessionId, status) {
    const entry = store.forSession(sessionId, false);
    if (!entry?.task || !Array.isArray(entry.task.events)) return;
    for (const event of entry.task.events) {
      if (event.status === "pending") event.status = status;
    }
  }
  function hasOpenTurn(session) {
    const events = session?.snapshotEvents?.();
    if (!Array.isArray(events)) return true;
    for (let index = events.length - 1; index >= 0; index -= 1) {
      const type = events[index]?.type;
      if (type === "turn/end") return false;
      if (type === "turn/start") return true;
    }
    return true;
  }
  function lastPermissionPreset(session) {
    const events = session?.snapshotEvents?.();
    if (!Array.isArray(events)) return null;
    for (let index = events.length - 1; index >= 0; index -= 1) {
      const event = events[index];
      if (event.type === "permission/preset") return typeof event.data?.preset === "string" ? event.data.preset : null;
    }
    return null;
  }
  function sendSteer(sessionId, text) {
    const agent = getAgent(sessionId);
    if (!agent || agent.status !== "running") return false;
    const session = agent.session ?? getSession(sessionId);
    if (session && !hasOpenTurn(session)) return false;
    try {
      agent.steer(pluginMessage(text));
      return true;
    } catch (error) {
      ctx.logger?.warn?.("dsh-mission-control: steer failed: %o", error);
      return false;
    }
  }
  function fireEvent(sessionId, eventId) {
    const entry = store.forSession(sessionId, false);
    const task = entry?.task;
    if (!task) return;
    const event = task.events?.find((candidate) => candidate.id === eventId);
    if (!event || event.status !== "pending") return;
    if (task.phase !== "running") {
      event.status = "skipped";
      store.save();
      return;
    }
    const liveSession = getSession(sessionId);
    if (liveSession && !hasOpenTurn(liveSession)) {
      event.status = "skipped";
      store.save();
      return;
    }
    const now = Date.now();
    const agent = getAgent(sessionId);
    if (event.kind === "end") {
      event.status = "fired";
      finishTask(sessionId, "timed-end");
      try {
        if (agent && agent.status === "running") agent.cancel({ kind: "hook", reason: "mission-control:auto-end" });
      } catch (error) {
        ctx.logger?.warn?.("dsh-mission-control: auto-end cancel failed: %o", error);
      }
      return;
    }
    if (event.kind === "limit") {
      event.status = "fired";
      task.limitHit = true;
      const elapsed = now - (task.startedAt ?? now);
      const text = `\u4EFB\u52A1\u9650\u65F6\u5DF2\u5230\uFF08\u5DF2\u7528\u65F6\u7EA6 ${Math.max(1, Math.round(elapsed / 6e4))} \u5206\u949F\uFF09\u3002\u8FD9\u662F\u4E00\u6761\u63D0\u9192\u3001\u4E0D\u662F\u786C\u6027\u7EA6\u675F\uFF1A\u8BF7\u5411\u7528\u6237\u6C47\u62A5\u5DF2\u5B8C\u6210\u5185\u5BB9\u3001\u672A\u5B8C\u6210\u90E8\u5206\u4E0E\u5EFA\u8BAE\uFF0C\u662F\u5426\u7EE7\u7EED\u7531\u7528\u6237\u51B3\u5B9A\u3002`;
      sendSteer(sessionId, text);
      store.save();
      return;
    }
    if (event.kind === "reminder") {
      event.status = "fired";
      const deadlineAt = task.deadlineAt ?? null;
      const limitMs = deadlineAt === null ? 0 : deadlineAt - (task.startedAt ?? now);
      const text = expandTemplate(event.text, {
        remainingMs: deadlineAt === null ? 0 : deadlineAt - now,
        overMs: deadlineAt === null ? 0 : now - deadlineAt,
        elapsedMs: now - (task.startedAt ?? now),
        limitMs
      });
      sendSteer(sessionId, text);
      store.save();
      return;
    }
    if (event.kind === "report") {
      event.status = "fired";
      const sent = sendSteer(sessionId, REPORT_STEER);
      if (sent) {
        task.pendingReportAt = now;
        task.pendingReportSince = now;
      }
      const next = task.config?.report?.mode === "interval" ? nextReportEvent(task.config, event.at, event.reportIndex ?? 0) : null;
      if (next !== null && task.phase === "running") {
        const added = { ...next, status: "pending" };
        task.events.push(added);
        scheduleEvent(sessionId, added);
      }
      store.save();
      return;
    }
  }
  function startTask(sessionId, at = Date.now()) {
    const session = getSession(sessionId);
    const entry = store.forSession(sessionId, false);
    const task = entry?.task;
    if (!session || !task || task.phase !== "armed") return;
    const now = at;
    const limitAt = task.config.limit === null ? null : task.config.limit.mode === "duration" ? now + task.config.limit.minutes * 6e4 : task.config.limit.at;
    const endAt = task.config.end === null ? null : task.config.end.mode === "duration" ? now + task.config.end.minutes * 6e4 : task.config.end.at;
    if (limitAt !== null && limitAt <= now || endAt !== null && endAt <= now) {
      task.phase = "stopped";
      task.error = "\u622A\u6B62\u65F6\u95F4\u5DF2\u8FC7\uFF0C\u4EFB\u52A1\u8282\u594F\u672A\u542F\u52A8";
      store.save();
      return;
    }
    const schedule = buildSchedule(task.config, now);
    task.phase = "running";
    task.startedAt = now;
    task.deadlineAt = schedule.limitAt;
    task.endAt = schedule.endAt;
    task.finishedAt = null;
    task.endedAt = null;
    task.error = null;
    task.events = schedule.events.map((event) => ({ ...event, status: "pending" }));
    task.feasibilityChecked = false;
    task.limitHit = false;
    task.difficulty = null;
    store.save();
    for (const event of task.events) scheduleEvent(sessionId, event);
  }
  function finishTask(sessionId, reason = "completed") {
    const entry = store.forSession(sessionId, false);
    const task = entry?.task;
    if (!task || task.phase !== "running" && task.phase !== "paused" && task.phase !== "armed") return;
    clearTimers(sessionId);
    allPending(sessionId, "cancelled");
    task.phase = reason === "manual-cancel" ? "armed" : reason === "timed-end" ? "ended" : "off";
    task.finishedAt = Date.now();
    resetTaskFields(task);
    if (reason === "timed-end") task.endedAt = task.finishedAt;
    task.finishReason = reason;
    store.save();
  }
  function pauseTask(sessionId, reason = "paused") {
    const entry = store.forSession(sessionId, false);
    const task = entry?.task;
    if (!task || task.phase !== "running") return;
    task.phase = "paused";
    task.pausedAt = Date.now();
    task.pauseReason = reason;
    task.pendingReportAt = null;
    clearTimers(sessionId);
    store.save();
  }
  function resumeTask(sessionId, reason = "resumed") {
    const entry = store.forSession(sessionId, false);
    const task = entry?.task;
    if (!task || task.phase !== "paused") return;
    if (task.pauseReason === "question" && runtimeOf(sessionId).questions > 0) return;
    const now = Date.now();
    const delta = Math.max(0, now - (task.pausedAt ?? now));
    task.startedAt = (task.startedAt ?? now) + delta;
    if (task.deadlineAt != null) task.deadlineAt += delta;
    if (task.endAt != null) task.endAt += delta;
    for (const event of task.events ?? []) {
      if (event.status === "pending") event.at += delta;
    }
    task.phase = "running";
    task.pausedAt = null;
    task.pauseReason = null;
    task.resumedAt = now;
    task.resumeReason = reason;
    store.save();
    for (const event of task.events ?? []) {
      if (event.status === "pending") scheduleEvent(sessionId, event);
    }
  }
  function lastUserPrompt(session) {
    const events = session.snapshotEvents();
    for (let index = events.length - 1; index >= 0; index -= 1) {
      const event = events[index];
      if (event.type === "user/message" && isHumanMessage(event.data)) {
        const text = textOfMessage(event.data);
        if (text !== "") return text;
      }
    }
    return "";
  }
  function resetTaskFields(task) {
    task.startedAt = null;
    task.deadlineAt = null;
    task.endAt = null;
    task.endedAt = null;
    task.error = null;
    task.difficulty = null;
    task.feasibilityChecked = false;
    task.limitHit = false;
    task.pendingReportAt = null;
    task.pendingReportSince = null;
    task.pausedAt = null;
    task.pauseReason = null;
    for (const event of task.events ?? []) {
      if (event.status === "pending") event.status = "cancelled";
    }
  }
  function restoreArmedTimersOnLoad() {
    const all = store.all();
    let changed = false;
    const now = Date.now();
    for (const [sessionId, entry] of Object.entries(all.sessions ?? {})) {
      if (entry?.pendingPlan) {
        entry.pendingPlan = null;
        changed = true;
      }
      if (Array.isArray(entry?.plans)) {
        for (const plan of entry.plans) {
          if (plan?.stage !== "generating") continue;
          plan.stage = "error";
          plan.error = "Plan \u751F\u6210\u88AB\u4E2D\u65AD\uFF08\u4F1A\u8BDD\u91CD\u542F\uFF09\uFF0C\u672A\u5199\u5165\u6587\u4EF6\u3002\u8BF7\u91CD\u8BD5\u3002";
          plan.updatedAt = Date.now();
          changed = true;
        }
      }
      const task = entry?.task;
      if (!task) continue;
      if (task.phase === "ended") {
        continue;
      }
      if (task.phase !== "running") {
        if (task.pendingReportAt) {
          task.pendingReportAt = null;
          changed = true;
        }
        continue;
      }
      const session = sessionId === NEW_CONVERSATION_SESSION ? null : getSession(sessionId);
      const agent = sessionId === NEW_CONVERSATION_SESSION ? null : getAgent(sessionId);
      const open = Boolean(session && agent && agent.status === "running" && hasOpenTurn(session));
      if (task.pendingReportAt) {
        task.pendingReportAt = null;
        changed = true;
      }
      for (const event of task.events ?? []) {
        if (event.status !== "pending") continue;
        if (event.at <= now && !open) {
          event.status = "skipped";
          changed = true;
        }
      }
    }
    if (changed) store.save();
    for (const [sessionId, entry] of Object.entries(all.sessions ?? {})) {
      const task = entry?.task;
      if (!task || task.phase !== "running") continue;
      for (const event of task.events ?? []) {
        if (event.status === "pending") scheduleEvent(sessionId, event);
      }
    }
  }
  function denialReason(mode, toolName) {
    const label = MODE_LABEL[mode] ?? "\u53D7\u9650";
    if (mode === "answer-only") {
      return `Mission Control\uFF1A\u5F53\u524D\u4F1A\u8BDD\u5904\u4E8E\u300C${label}\u300D\u6A21\u5F0F\uFF0C\u6587\u4EF6\u4FEE\u6539\u7C7B\u5DE5\u5177 "${toolName}" \u88AB\u7981\u7528\u3002\u8BF7\u76F4\u63A5\u6839\u636E\u7528\u6237\u95EE\u9898\u548C\u6B64\u524D\u5BF9\u8BDD\u56DE\u7B54\u3002`;
    }
    return `Mission Control\uFF1A\u5F53\u524D\u4F1A\u8BDD\u5904\u4E8E\u300C${label}\u300D\u6A21\u5F0F\uFF0C\u5DE5\u5177 "${toolName}" \u88AB\u7981\u7528\u3002\u53EA\u53EF\u4F7F\u7528\u53EA\u8BFB\u67E5\u8BE2\u5DE5\u5177\uFF1B\u8BF7\u76F4\u63A5\u6309\u5F53\u524D\u6A21\u5F0F\u56DE\u7B54\u3002`;
  }
  function blocksTool(mode, toolName) {
    if (mode === "plan-only") return !PLAN_TOOLS.has(toolName);
    if (mode === "answer-only") return isAnswerBlockedTool(toolName);
    return false;
  }
  function detachRestriction(agentState) {
    if (agentState.disposeRestrict) {
      try {
        agentState.disposeRestrict();
      } catch {
      }
      agentState.disposeRestrict = null;
    }
  }
  let scopeWrites = 0;
  let scopeRefreshScheduled = false;
  function refreshAgentScope(agent) {
    if (!agent) return;
    const agentState = agentRuntime.get(agent);
    if (!agentState) return;
    scopeWrites += 1;
    try {
      detachRestriction(agentState);
      const mode = readMode(agent.session);
      agentState.mode = mode;
      if (mode !== "standard") {
        const denied = ctx.tools.getAll(agent).map((tool) => tool.name).filter((toolName) => blocksTool(mode, toolName) && toolName !== "run_code");
        if (denied.length > 0) {
          agentState.disposeRestrict = agent.ctx.tools.restrict({ deny: denied });
        }
      }
    } catch (error) {
      ctx.logger?.warn?.("dsh-mission-control: restrict failed for %s: %o", agent.id, error);
    } finally {
      scopeWrites -= 1;
    }
  }
  function refreshAllAgentScopes() {
    if (disposed) return;
    for (const agent of agentRuntime.keys()) refreshAgentScope(agent);
  }
  function scheduleScopeRefresh() {
    if (disposed || scopeWrites > 0 || scopeRefreshScheduled) return;
    scopeRefreshScheduled = true;
    queueMicrotask(() => {
      scopeRefreshScheduled = false;
      refreshAllAgentScopes();
    });
  }
  function attachAgent(agent) {
    if (agentRuntime.has(agent)) return;
    const state = { mode: "standard", disposeGuard: null, disposeRestrict: null };
    try {
      state.disposeGuard = agent.ctx.tools.guard((exec) => {
        const currentMode = readMode(exec.agent?.session ?? agent.session);
        if (!blocksTool(currentMode, exec.name)) return void 0;
        return { reason: denialReason(currentMode, exec.name) };
      });
    } catch (error) {
      ctx.logger?.warn?.("dsh-mission-control: guard registration failed for %s: %o", agent.id, error);
    }
    agentRuntime.set(agent, state);
    refreshAgentScope(agent);
  }
  function detachAgent(agent) {
    const state = agentRuntime.get(agent);
    if (!state) return;
    detachRestriction(state);
    if (state.disposeGuard) {
      try {
        state.disposeGuard();
      } catch {
      }
    }
    agentRuntime.delete(agent);
  }
  const MAX_PLAN_PROMPTS = 40;
  function planList(entry) {
    if (!Array.isArray(entry.plans)) entry.plans = [];
    return entry.plans;
  }
  function findPlan(entry, turn) {
    return planList(entry).find((plan) => plan.turn === turn);
  }
  function putPlan(entry, record) {
    const next = planList(entry).filter((plan) => plan.turn !== record.turn);
    next.push(record);
    next.sort((left, right) => left.turn - right.turn);
    if (next.length > MAX_PLAN_PROMPTS) next.splice(0, next.length - MAX_PLAN_PROMPTS);
    entry.plans = next;
    return record;
  }
  function promptPlan(session, turn) {
    if (typeof turn !== "number") return;
    const entry = store.forSession(session.id);
    if (findPlan(entry, turn)) return;
    putPlan(entry, {
      turn,
      stage: "prompt",
      targetInput: withTrailingSeparator(defaultPlanDirectory(cwdOf(session))),
      createdAt: Date.now(),
      updatedAt: Date.now()
    });
    store.save();
  }
  function finishPlanGeneration(session, turn, pending, reason) {
    const entry = store.forSession(session.id);
    const dropGenerating = () => {
      entry.plans = planList(entry).filter((plan) => plan.stage !== "generating");
    };
    if (reason?.kind !== "completed") {
      dropGenerating();
      putPlan(entry, { turn, stage: "error", targetInput: pending.targetInput, error: "Plan \u751F\u6210\u88AB\u4E2D\u65AD\uFF0C\u672A\u5199\u5165\u6587\u4EF6\u3002\u8BF7\u91CD\u8BD5\u3002", updatedAt: Date.now() });
      store.save();
      return;
    }
    let raw = typeof pending.lastText === "string" ? pending.lastText : "";
    if (raw === "") {
      const events = session.snapshotEvents();
      for (let index = events.length - 1; index >= 0; index -= 1) {
        const event = events[index];
        if (event.seq < (pending.baselineSeq ?? 0)) continue;
        if (event.type !== "assistant/message") continue;
        const text = textOfMessage(event.data?.message);
        if (text !== "") {
          raw = text;
          break;
        }
      }
    }
    const markdown = extractPlanMarkdown(raw);
    dropGenerating();
    if (markdown === "") {
      putPlan(entry, {
        turn,
        stage: "error",
        targetInput: pending.targetInput,
        error: "\u6A21\u578B\u6CA1\u6709\u8FD4\u56DE\u53EF\u4FDD\u5B58\u7684 Plan \u5185\u5BB9\uFF0C\u8BF7\u91CD\u8BD5\u3002",
        updatedAt: Date.now()
      });
      store.save();
      return;
    }
    const result = writePlanFile(pending.target, markdown);
    if (!result.ok) {
      putPlan(entry, {
        turn,
        stage: "error",
        targetInput: pending.targetInput,
        error: result.message,
        updatedAt: Date.now()
      });
      store.save();
      return;
    }
    putPlan(entry, {
      turn,
      stage: "ready",
      targetInput: pending.targetInput,
      path: result.path,
      title: markdown.split(/\r?\n/).find((line) => /^#{1,6}\s+/.test(line))?.replace(/^#{1,6}\s+/, "").trim() ?? path3.basename(result.path),
      createdAt: Date.now(),
      updatedAt: Date.now()
    });
    store.save();
  }
  function pickRestorePreset(session, entry) {
    const permission = ctx.get("permissionPresets");
    if (!permission || typeof permission.catalog !== "function") return null;
    let options = [];
    try {
      options = permission.catalog().options.map((option) => option.value);
    } catch {
      return null;
    }
    const preferred = entry.prePlanPreset;
    if (typeof preferred === "string" && preferred !== "custom" && preferred !== "read-only" && options.includes(preferred)) return preferred;
    for (const candidate of ["workspace-write", "danger-full-access", "auto"]) {
      if (options.includes(candidate)) return candidate;
    }
    return options.find((value) => value !== "read-only" && value !== "custom") ?? null;
  }
  function switchToPreset(sessionId, preset) {
    const session = getSession(sessionId);
    const permission = ctx.get("permissionPresets");
    if (!session) return { ok: false, message: "\u627E\u4E0D\u5230\u8FD9\u4E2A\u4F1A\u8BDD" };
    if (!permission) return { ok: false, message: "\u5F53\u524D\u73AF\u5883\u4E0D\u652F\u6301\u6743\u9650\u9884\u8BBE" };
    try {
      permission.set(session, preset);
      if (lastPermissionPreset(session) !== preset) session.append("permission/preset", { preset });
      modeCache.set(sessionId, CUSTOM_MODES.has(preset) ? preset : "standard");
      return { ok: true };
    } catch (error) {
      return { ok: false, message: error?.message ?? String(error) };
    }
  }
  function switchToCustom(sessionId, mode) {
    const session = getSession(sessionId);
    if (!session) return { ok: false, message: "\u627E\u4E0D\u5230\u8FD9\u4E2A\u4F1A\u8BDD" };
    const entry = store.forSession(sessionId);
    const previousMode = readMode(session);
    const permission = ctx.get("permissionPresets");
    if (mode === "plan-only" && previousMode !== "plan-only" && entry.prePlanPreset == null && permission) {
      try {
        entry.prePlanPreset = permission.current(session);
      } catch {
        entry.prePlanPreset = null;
      }
    }
    if (permission && mode === "plan-only") {
      try {
        permission.set(session, "read-only");
      } catch {
      }
    }
    if (permission && mode === "answer-only" && previousMode === "plan-only") {
      const target = pickRestorePreset(session, entry) ?? "workspace-write";
      try {
        permission.set(session, target);
      } catch {
      }
      entry.prePlanPreset = null;
    }
    if (lastPermissionPreset(session) !== mode) session.append("permission/preset", { preset: mode });
    modeCache.set(sessionId, mode);
    if (mode === "plan-only" && previousMode !== "plan-only") {
      entry.plans = [];
      entry.pendingPlan = null;
    }
    if (mode === "answer-only") {
      entry.plans = [];
      entry.pendingPlan = null;
    }
    store.save();
    return { ok: true };
  }
  ctx.on("agent/created", ({ agent }) => {
    attachAgent(agent);
  });
  ctx.on("agent/disposed", ({ agent }) => {
    detachAgent(agent);
  });
  ctx.on("tools/change", () => {
    if (scopeWrites > 0) return;
    scheduleScopeRefresh();
  }, { global: true });
  for (const agent of ctx.agents.list()) attachAgent(agent);
  ctx.on("user-questions/request", async (request, next) => {
    const sessionId = request?.agent?.id;
    if (sessionId) {
      runtimeOf(sessionId).questions += 1;
      pauseTask(sessionId, "question");
    }
    try {
      return await next();
    } finally {
      if (sessionId) {
        const runtime = runtimeOf(sessionId);
        runtime.questions = Math.max(0, runtime.questions - 1);
        if (runtime.questions === 0) {
          const task = store.forSession(sessionId, false)?.task;
          if (task?.phase === "paused" && task.pauseReason === "question") resumeTask(sessionId, "question");
        }
      }
    }
  });
  ctx.on("agent/pre-step", async ({ agent, messages }, next) => {
    const decision = await next();
    if (decision.kind === "reject") return decision;
    try {
      const entry = store.forSession(agent.id, false);
      const task = entry?.task;
      if (!task || task.phase !== "running" || task.feasibilityChecked) return decision;
      task.feasibilityChecked = true;
      const limitMinutes = task.deadlineAt === null ? null : Math.max(0, (task.deadlineAt - Date.now()) / 6e4);
      let prompt = "";
      if (Array.isArray(messages)) {
        for (let index = messages.length - 1; index >= 0; index -= 1) {
          const message = messages[index];
          if (isHumanMessage(message)) {
            const text = textOfMessage(message);
            if (text !== "") {
              prompt = text;
              break;
            }
          }
        }
      }
      if (prompt === "") prompt = lastUserPrompt(agent.session);
      const difficulty = heuristicDifficulty(prompt, limitMinutes);
      task.difficulty = difficulty;
      store.save();
    } catch (error) {
      ctx.logger?.warn?.("dsh-mission-control: pre-step difficulty check failed: %o", error);
    }
    return decision;
  });
  const permissionCommandRuns = /* @__PURE__ */ new Map();
  ctx.on("session/event", (session, event) => {
    try {
      if (event.type === "permission/preset") {
        const mode = CUSTOM_MODES.has(event.data?.preset) ? event.data.preset : "standard";
        if (session.id !== void 0) modeCache.set(session.id, mode);
      }
      if (event.type === "turn/start") {
        const entry = store.forSession(session.id, false);
        if (entry?.task?.phase === "paused" && entry.task.pauseReason !== "question") {
          resumeTask(session.id, "turn-start");
        }
        if (entry?.pendingPlan && entry.pendingPlan.expectedTurn == null) {
          entry.pendingPlan.expectedTurn = event.data?.turn;
          store.save();
        }
      } else if (event.type === "user/message") {
        let entry = store.forSession(session.id, false);
        const data = event.data;
        if (isHumanMessage(data)) {
          const draft = store.forSession(NEW_CONVERSATION_SESSION, false);
          if (!entry?.task && draft?.task) {
            if (!entry) entry = store.forSession(session.id);
            if (!entry.task) {
              entry.task = draft.task;
              draft.task = null;
              store.save();
            }
          }
          if (entry?.task?.phase === "armed") startTask(session.id, event.time ?? Date.now());
          else if (entry?.task?.phase === "paused") resumeTask(session.id, "next-message");
          const runningTask = entry?.task;
          if (runningTask?.phase === "running" && !runningTask.difficulty) {
            const limitMinutes = runningTask.deadlineAt === null ? null : Math.max(0, (runningTask.deadlineAt - (event.time ?? Date.now())) / 6e4);
            runningTask.difficulty = heuristicDifficulty(textOfMessage(data), limitMinutes);
            store.save();
          }
        }
      } else if (event.type === "turn/end") {
        const entry = store.forSession(session.id);
        if (entry.pendingPlan) {
          const pending = entry.pendingPlan;
          if (pending.expectedTurn == null || pending.expectedTurn === event.data?.turn) {
            entry.pendingPlan = null;
            finishPlanGeneration(session, event.data?.turn, pending, event.data?.reason);
          }
        } else if (readMode(session) === "plan-only") {
          promptPlan(session, event.data.turn);
        }
        const task = entry.task;
        if (task && (task.phase === "running" || task.phase === "paused")) {
          const reason = event.data?.reason;
          if (reason?.kind === "completed") finishTask(session.id, "completed");
          else if (reason?.reason?.kind === "user") pauseTask(session.id, "manual");
          else pauseTask(session.id, reason?.kind ?? "paused");
        }
      } else if (event.type === "assistant/message") {
        const entry = store.forSession(session.id, false);
        if (entry?.pendingPlan && (entry.pendingPlan.expectedTurn == null || entry.pendingPlan.expectedTurn === event.data?.turn)) {
          const pendingText = textOfMessage(event.data?.message);
          if (pendingText !== "") {
            entry.pendingPlan.lastText = pendingText;
            store.save();
          }
        }
        const task = entry?.task;
        if (task?.pendingReportAt && event.time >= task.pendingReportAt) {
          const blocks = Array.isArray(event.data?.message?.content) ? event.data.message.content : [];
          const callsTool = blocks.some((block) => block && block.type === "tool-call");
          const text = textOfMessage(event.data?.message);
          if (!callsTool && text !== "") {
            addInbox(session.id, {
              id: randomUUID(),
              kind: "report",
              title: "\u8FDB\u5EA6\u6C47\u62A5",
              text: `${REPORT_FALLBACK_TEXT}
${text}`,
              ts: Date.now(),
              read: false,
              meta: { fallback: true }
            });
          }
          task.pendingReportAt = null;
          store.save();
        }
      } else if (event.type === "tool/call" && event.data?.name === TOOL_NAME) {
        const entry = store.forSession(session.id, false);
        if (entry?.task) {
          entry.task.pendingReportAt = null;
          store.save();
        }
      } else if (event.type === "permission/preset") {
        queueMicrotask(() => {
          try {
            refreshAgentScope(getAgent(session.id));
          } catch {
          }
        });
      } else if (event.type === "command/run" && event.data?.name === "permission") {
        permissionCommandRuns.set(session.id, { commandId: event.data.commandId, args: event.data.args });
      } else if (event.type === "command/done") {
        const run = permissionCommandRuns.get(session.id);
        if (run && run.commandId === event.data?.commandId) {
          permissionCommandRuns.delete(session.id);
          const arg = typeof run.args === "string" ? run.args.trim() : "";
          if (event.data?.kind === "success" && arg !== "" && !CUSTOM_MODES.has(arg)) {
            queueMicrotask(() => {
              try {
                const entry = store.forSession(session.id);
                entry.plans = [];
                entry.pendingPlan = null;
                entry.prePlanPreset = null;
                store.save();
                if (lastPermissionPreset(session) !== arg) session.append("permission/preset", { preset: arg });
                refreshAgentScope(getAgent(session.id));
              } catch {
              }
            });
          }
        }
      }
    } catch (error) {
      ctx.logger?.warn?.("dsh-mission-control: session event handling failed: %o", error);
    }
  });
  let sectionBase = 900;
  try {
    const order = ctx.systemPrompt.getSectionOrder("PLAN_POLICY");
    if (typeof order === "number" && Number.isFinite(order)) sectionBase = order + 20;
  } catch {
  }
  ctx.systemPrompt.section({
    name: "mission-control:mode",
    order: sectionBase,
    text: (context) => {
      if (!context?.agent) return "";
      return modePrompt(readMode(context.agent.session));
    }
  });
  ctx.systemPrompt.section({
    name: "mission-control:rhythm",
    order: sectionBase + 1,
    text: (context) => {
      if (!context?.agent) return "";
      const entry = store.forSession(context.agent.id, false);
      const task = entry?.task;
      if (!task) return "";
      if (task.phase === "armed") {
        return "## Mission Control \u4EFB\u52A1\u8282\u594F\n\u4EFB\u52A1\u8282\u594F\u5DF2\u5C31\u7EEA\uFF0C\u5C06\u5728\u4E0B\u4E00\u6761\u7528\u6237\u6D88\u606F\u5F00\u59CB\u65F6\u8BA1\u65F6\u3002\u8BF7\u6309\u8BE5\u8282\u594F\u7684\u9650\u65F6/\u6C47\u62A5\u5B89\u6392\u5DE5\u4F5C\u3002";
      }
      if (task.phase !== "running") return "";
      const now = Date.now();
      const lines = ["## Mission Control \u4EFB\u52A1\u8282\u594F"];
      if (task.deadlineAt) {
        const remaining = task.deadlineAt - now;
        lines.push(`- \u5F53\u524D\u4EFB\u52A1\u9650\u65F6\u622A\u6B62\uFF1A${localTime(task.deadlineAt)}\uFF08${remaining >= 0 ? `\u8FD8\u5269\u7EA6 ${Math.max(1, Math.round(remaining / 6e4))} \u5206\u949F` : `\u5DF2\u8D85\u65F6\u7EA6 ${Math.max(1, Math.round(-remaining / 6e4))} \u5206\u949F`}\uFF09\u3002`);
        lines.push("- \u5148\u6839\u636E\u7528\u6237\u63D0\u793A\u8BCD\u5FEB\u901F\u5224\u65AD\u5DE5\u4F5C\u91CF\u4E0E\u96BE\u5EA6\u3002\u82E5\u660E\u663E\u65E0\u6CD5\u5728\u9650\u65F6\u5185\u5B8C\u6210\uFF0C\u8BF7\u5728\u52A8\u624B\u524D\u7ACB\u5373\u63D0\u9192\u7528\u6237\uFF0C\u5E76\u7ED9\u51FA\u7F29\u5C0F\u8303\u56F4\u3001\u5EF6\u957F\u65F6\u95F4\u6216\u5148\u505A\u6700\u5C0F\u53EF\u884C\u90E8\u5206\u7684\u5EFA\u8BAE\u3002");
        lines.push("- \u9650\u65F6\u53EA\u662F\u63D0\u9192\uFF0C\u4E0D\u662F\u786C\u6027\u7EA6\u675F\uFF1A\u4E0D\u8981\u4E3A\u4E86\u8D76\u65F6\u95F4\u727A\u7272\u8D28\u91CF\u6216\u8C0E\u62A5\u5B8C\u6210\uFF1B\u9700\u8981\u7F29\u5C0F\u8303\u56F4\u6216\u5EF6\u957F\u65F6\u95F4\u65F6\u76F4\u63A5\u5411\u7528\u6237\u8BF4\u660E\u3002");
      }
      if (task.difficulty) {
        lines.push(`- \u63D0\u793A\u8BCD\u521D\u5224\uFF1A\u9884\u8BA1\u7EA6 ${Math.round(task.difficulty.estimateMinutes)} \u5206\u949F\uFF08${task.difficulty.level}\uFF09\u3002\u6700\u7EC8\u4EE5\u4F60\u5BF9\u4EFB\u52A1\u7684\u7406\u89E3\u4E3A\u51C6\u3002`);
      }
      if (task.difficulty?.likelyInfeasible && task.deadlineAt !== null) {
        const notice = feasibilityNotice(task.difficulty, Math.max(0, (task.deadlineAt - now) / 6e4));
        if (notice !== "") lines.push("", notice);
      }
      if (task.config?.report) {
        lines.push("- \u6536\u5230 Mission Control \u7684\u5B9A\u65F6\u6C47\u62A5\u8BF7\u6C42\u65F6\uFF0C\u8BF7\u8C03\u7528 mission_control_report \u5DE5\u5177\u5199\u5165\u6536\u4EF6\u7BB1\uFF0C\u7136\u540E\u7ACB\u5373\u7EE7\u7EED\u4EFB\u52A1\uFF0C\u4E0D\u8981\u7B49\u5F85\u7528\u6237\u56DE\u590D\u3002");
      }
      return lines.join("\n");
    }
  });
  ctx.tools.register({
    name: TOOL_NAME,
    host: "independent",
    description: "\u628A\u5F53\u524D\u4EFB\u52A1\u7684\u8FDB\u5EA6\u7B80\u62A5\u5199\u5165 Mission Control \u7684\u5BF9\u8BDD\u6536\u4EF6\u7BB1\uFF08\u4E0D\u6253\u65AD\u4EFB\u52A1\uFF09\u3002\u6536\u5230 Mission Control \u7684\u5B9A\u65F6\u6C47\u62A5\u8BF7\u6C42\u65F6\u8C03\u7528\uFF1B\u4E5F\u53EF\u5728\u7528\u6237\u8981\u6C42\u6C47\u62A5\u8FDB\u5EA6\u65F6\u8C03\u7528\u3002\u4E0D\u8981\u7528\u5B83\u63D0\u95EE\u3002",
    parameters: {
      type: "object",
      properties: {
        progress: { type: "string", description: "\u5F53\u524D\u8FDB\u5EA6\uFF1A\u5DF2\u7ECF\u5B8C\u6210\u7684\u5185\u5BB9\u3002" },
        remaining: { type: "string", description: "\u9884\u8BA1\u5269\u4F59\u4EFB\u52A1\u603B\u91CF\u6216\u5269\u4F59\u6B65\u9AA4\u3002" },
        eta: { type: "string", description: "\u9884\u8BA1\u5B8C\u6210\u65F6\u95F4\u6216\u5269\u4F59\u8017\u65F6\u3002" },
        note: { type: "string", description: "\u53EF\u9009\u8865\u5145\u3002" }
      },
      required: ["progress", "remaining", "eta"],
      additionalProperties: false
    },
    output: {
      schema: { type: "object", properties: { ok: { type: "boolean" } }, required: ["ok"] },
      render: () => [{ type: "text", text: "\u5DF2\u5199\u5165\u5BF9\u8BDD\u6536\u4EF6\u7BB1\u3002\u8BF7\u7EE7\u7EED\u5F53\u524D\u4EFB\u52A1\uFF0C\u65E0\u9700\u7B49\u5F85\u7528\u6237\u56DE\u590D\u3002" }]
    },
    timeoutMs: 15e3,
    execute(args, exec) {
      if (!exec.agent) throw new Error("mission_control_report \u9700\u8981\u4E00\u4E2A Agent \u4F1A\u8BDD");
      if (typeof args?.progress !== "string" || args.progress.trim() === "" || typeof args?.remaining !== "string" || args.remaining.trim() === "" || typeof args?.eta !== "string" || args.eta.trim() === "") {
        throw new Error("progress\u3001remaining\u3001eta \u5747\u4E3A\u5FC5\u586B\u7684\u975E\u7A7A\u5B57\u7B26\u4E32");
      }
      addInbox(exec.agent.id, reportEntry(args));
      return { ok: true };
    }
  });
  function sendJson(res, status, payload) {
    res.statusCode = status;
    res.setHeader("content-type", "application/json; charset=utf-8");
    res.setHeader("cache-control", "no-store");
    res.end(JSON.stringify(payload));
  }
  const success = (res, value) => sendJson(res, 200, { ok: true, value });
  const failure = (res, code, message, status = 400) => sendJson(res, status, { ok: false, code, message, details: {} });
  function readJsonBody(req) {
    return new Promise((resolve) => {
      let size = 0;
      const chunks = [];
      req.on("data", (chunk) => {
        size += chunk.length;
        if (size > MAX_BODY_BYTES) {
          req.destroy();
          resolve(null);
          return;
        }
        chunks.push(chunk);
      });
      req.on("end", () => {
        if (size === 0) {
          resolve({});
          return;
        }
        try {
          const parsed = JSON.parse(Buffer.concat(chunks).toString("utf8"));
          resolve(isObject2(parsed) ? parsed : null);
        } catch {
          resolve(null);
        }
      });
      req.on("error", () => resolve(null));
    });
  }
  const bodySession = (body) => typeof body?.sessionId === "string" && body.sessionId !== "" ? body.sessionId : null;
  const handlers = {
    prefs: async (req, res) => {
      const method = (req.method ?? "GET").toUpperCase();
      if (method === "GET") return success(res, store.preferences());
      if (method !== "POST") return failure(res, "method-not-allowed", "method not allowed", 405);
      const body = await readJsonBody(req);
      if (body === null) return failure(res, "bad-request", "prefs body must be a JSON object");
      const prefs = store.preferences();
      if (Object.hasOwn(body, "inboxExpanded") && typeof body.inboxExpanded === "boolean") {
        prefs.inboxExpanded = body.inboxExpanded;
      }
      for (const key of ["cardPosition", "panelPosition"]) {
        if (!Object.hasOwn(body, key)) continue;
        if (body[key] === null) {
          prefs[key] = null;
          continue;
        }
        if (isObject2(body[key]) && Number.isFinite(body[key].x) && Number.isFinite(body[key].y)) {
          prefs[key] = { x: Math.round(body[key].x), y: Math.round(body[key].y) };
        }
      }
      if (Object.hasOwn(body, "cardCollapsed") && typeof body.cardCollapsed === "boolean") {
        prefs.cardCollapsed = body.cardCollapsed;
      }
      if (Object.hasOwn(body, "dockExpanded") && typeof body.dockExpanded === "boolean") {
        prefs.dockExpanded = body.dockExpanded;
      }
      if (Object.hasOwn(body, "dockBottom")) {
        if (body.dockBottom === null) prefs.dockBottom = null;
        else if (Number.isFinite(body.dockBottom)) prefs.dockBottom = Math.round(body.dockBottom);
      }
      if (Object.hasOwn(body, "draft")) {
        if (body.draft === null) prefs.draft = null;
        else if (isObject2(body.draft) && JSON.stringify(body.draft).length <= 6e4) prefs.draft = body.draft;
        else return failure(res, "invalid-prefs", "draft is too large or not an object");
      }
      if (Object.hasOwn(body, "drafts")) {
        if (body.drafts === null) {
          prefs.drafts = {};
        } else if (!isObject2(body.drafts)) {
          return failure(res, "invalid-prefs", "drafts must be an object");
        } else {
          const merged = isObject2(prefs.drafts) ? prefs.drafts : {};
          for (const [sid, draft] of Object.entries(body.drafts).slice(0, 100)) {
            if (typeof sid !== "string" || sid === "") continue;
            if (draft === null) {
              delete merged[sid];
              continue;
            }
            if (isObject2(draft) && JSON.stringify(draft).length <= 6e4) merged[sid] = draft;
          }
          prefs.drafts = merged;
        }
      }
      if (Object.hasOwn(body, "presets")) {
        if (!Array.isArray(body.presets)) return failure(res, "invalid-prefs", "presets must be an array");
        const clean = [];
        for (const item of body.presets.slice(0, 30)) {
          if (!isObject2(item) || !isObject2(item.form)) continue;
          const id = typeof item.id === "string" ? item.id.slice(0, 80) : "";
          const name2 = typeof item.name === "string" ? item.name.trim().slice(0, 60) : "";
          if (id === "" || name2 === "") continue;
          const candidate = { id, name: name2, form: item.form };
          if (JSON.stringify(candidate).length <= 6e4) clean.push(candidate);
        }
        prefs.presets = clean;
      }
      store.save();
      success(res, prefs);
    },
    "GET state": async (req, res) => {
      const url = new URL(req.url ?? "/", "http://local");
      const sessionId = url.searchParams.get("sessionId");
      if (!sessionId) return failure(res, "bad-request", "\u7F3A\u5C11 sessionId");
      const state = publicState(sessionId);
      if (!state) return failure(res, "session-not-found", "\u627E\u4E0D\u5230\u8FD9\u4E2A\u4F1A\u8BDD", 404);
      success(res, state);
    },
    "POST mode": async (req, res) => {
      const body = await readJsonBody(req);
      const sessionId = bodySession(body);
      if (!sessionId || !getSession(sessionId)) return failure(res, "session-not-found", "\u627E\u4E0D\u5230\u8FD9\u4E2A\u4F1A\u8BDD", 404);
      if (typeof body.mode === "string" && CUSTOM_MODES.has(body.mode)) {
        const result = switchToCustom(sessionId, body.mode);
        if (!result.ok) return failure(res, "mode-switch-failed", result.message);
        refreshAgentScope(getAgent(sessionId));
        return success(res, publicState(sessionId));
      }
      if (typeof body.preset === "string" && body.preset !== "") {
        if (CONFIRMED_PRESETS.has(body.preset) && body.confirmed !== true) {
          return failure(res, "confirmation-required", "\u542F\u7528\u5B8C\u5168\u6743\u9650\u6216\u81EA\u52A8\u5BA1\u67E5\u524D\u9700\u8981\u786E\u8BA4\u98CE\u9669");
        }
        const result = switchToPreset(sessionId, body.preset);
        if (!result.ok) return failure(res, "mode-switch-failed", result.message);
        const entry = store.forSession(sessionId);
        entry.plans = [];
        entry.pendingPlan = null;
        entry.prePlanPreset = null;
        store.save();
        refreshAgentScope(getAgent(sessionId));
        return success(res, publicState(sessionId));
      }
      return failure(res, "bad-request", "mode \u6216 preset \u65E0\u6548");
    },
    "POST task": async (req, res) => {
      const body = await readJsonBody(req);
      const sessionId = bodySession(body);
      if (!sessionId || sessionId !== NEW_CONVERSATION_SESSION && !getSession(sessionId)) return failure(res, "session-not-found", "\u627E\u4E0D\u5230\u8FD9\u4E2A\u4F1A\u8BDD", 404);
      const normalized = normalizeTaskConfig(body.config, Date.now());
      if (!normalized.ok) return failure(res, "invalid-config", normalized.message);
      const entry = store.forSession(sessionId);
      clearTimers(sessionId);
      if (!hasTaskRhythm(normalized.config)) {
        entry.task = null;
        store.save();
        return success(res, publicState(sessionId));
      }
      const now = Date.now();
      entry.task = {
        config: normalized.config,
        phase: "armed",
        createdAt: now,
        startedAt: null,
        deadlineAt: null,
        endAt: null,
        events: [],
        difficulty: null,
        feasibilityChecked: false,
        limitHit: false,
        pendingReportAt: null
      };
      const liveAgent = sessionId === NEW_CONVERSATION_SESSION ? null : getAgent(sessionId);
      if (liveAgent && liveAgent.status === "running") startTask(sessionId, now);
      store.save();
      success(res, publicState(sessionId));
    },
    "POST task/stop": async (req, res) => {
      const body = await readJsonBody(req);
      const sessionId = bodySession(body);
      if (!sessionId || sessionId !== NEW_CONVERSATION_SESSION && !getSession(sessionId)) return failure(res, "session-not-found", "\u627E\u4E0D\u5230\u8FD9\u4E2A\u4F1A\u8BDD", 404);
      clearTimers(sessionId);
      const entry = store.forSession(sessionId);
      entry.task = null;
      store.save();
      success(res, publicState(sessionId));
    },
    "POST task/cancel": async (req, res) => {
      const body = await readJsonBody(req);
      const sessionId = bodySession(body);
      if (!sessionId || !getSession(sessionId)) return failure(res, "session-not-found", "\u627E\u4E0D\u5230\u8FD9\u4E2A\u4F1A\u8BDD", 404);
      const entry = store.forSession(sessionId, false);
      const task = entry?.task;
      if (!task || task.phase !== "running" && task.phase !== "paused") {
        return failure(res, "no-active-task", "\u5F53\u524D\u6CA1\u6709\u6B63\u5728\u8FDB\u884C\u7684\u4EFB\u52A1", 409);
      }
      const agent = getAgent(sessionId);
      finishTask(sessionId, "manual-cancel");
      try {
        if (agent && agent.status === "running") agent.cancel({ kind: "hook", reason: "mission-control:manual-cancel" });
      } catch (error) {
        ctx.logger?.warn?.("dsh-mission-control: manual cancel failed: %o", error);
      }
      success(res, publicState(sessionId));
    },
    "POST task/toggle": async (req, res) => {
      const body = await readJsonBody(req);
      const sessionId = bodySession(body);
      if (!sessionId || sessionId !== NEW_CONVERSATION_SESSION && !getSession(sessionId)) return failure(res, "session-not-found", "\u627E\u4E0D\u5230\u8FD9\u4E2A\u4F1A\u8BDD", 404);
      const entry = store.forSession(sessionId, false);
      const task = entry?.task;
      if (!task?.config) return failure(res, "no-task-config", "\u8FD8\u6CA1\u6709\u53EF\u542F\u7528\u7684\u4EFB\u52A1\u8282\u594F\u9884\u8BBE", 400);
      if (body.enabled === true) {
        if (task.phase === "off" || task.phase === "ended" || task.phase === "stopped") {
          task.phase = "armed";
          task.finishedAt = null;
          task.finishReason = null;
          task.error = null;
          const liveAgent = sessionId === NEW_CONVERSATION_SESSION ? null : getAgent(sessionId);
          if (liveAgent && liveAgent.status === "running") startTask(sessionId);
          store.save();
        }
      } else if (body.enabled === false) {
        if (["running", "paused", "armed"].includes(task.phase)) finishTask(sessionId, "switch-off");
      } else {
        return failure(res, "bad-request", "enabled \u5FC5\u987B\u662F\u5E03\u5C14\u503C");
      }
      success(res, publicState(sessionId));
    },
    "POST inbox/read": async (req, res) => {
      const body = await readJsonBody(req);
      const sessionId = bodySession(body);
      if (!sessionId || !getSession(sessionId)) return failure(res, "session-not-found", "\u627E\u4E0D\u5230\u8FD9\u4E2A\u4F1A\u8BDD", 404);
      const entry = store.forSession(sessionId);
      const ids = Array.isArray(body.ids) ? new Set(body.ids) : null;
      for (const message of entry.inbox) {
        if (message && typeof message === "object" && (ids === null || ids.has(message.id))) message.read = true;
      }
      store.save();
      success(res, publicState(sessionId));
    },
    "POST inbox/clear": async (req, res) => {
      const body = await readJsonBody(req);
      const sessionId = bodySession(body);
      if (!sessionId || !getSession(sessionId)) return failure(res, "session-not-found", "\u627E\u4E0D\u5230\u8FD9\u4E2A\u4F1A\u8BDD", 404);
      const entry = store.forSession(sessionId);
      entry.inbox = [];
      store.save();
      success(res, publicState(sessionId));
    },
    "POST plan/request": async (req, res) => {
      const body = await readJsonBody(req);
      const sessionId = bodySession(body);
      const session = sessionId ? getSession(sessionId) : null;
      if (!session) return failure(res, "session-not-found", "\u627E\u4E0D\u5230\u8FD9\u4E2A\u4F1A\u8BDD", 404);
      if (readMode(session) !== "plan-only") return failure(res, "not-plan-mode", "\u53EA\u6709\u300C\u4F18\u5148Plan\u300D\u6A21\u5F0F\u53EF\u4EE5\u751F\u6210 Plan \u6587\u4EF6");
      const agent = getAgent(sessionId);
      if (!agent) return failure(res, "no-agent", "\u8FD9\u4E2A\u4F1A\u8BDD\u5F53\u524D\u6CA1\u6709\u53EF\u7528\u7684 Agent");
      const turn = Number(body.turn);
      if (!Number.isInteger(turn)) return failure(res, "bad-request", "\u7F3A\u5C11 Plan \u6240\u5C5E\u7684 turn");
      const entry = store.forSession(sessionId);
      const promptRecord = findPlan(entry, turn);
      if (!promptRecord) return failure(res, "plan-stale", "\u8FD9\u6761 Plan \u63D0\u793A\u5DF2\u5931\u6548\uFF0C\u8BF7\u6839\u636E\u6700\u65B0\u56DE\u590D\u91CD\u65B0\u64CD\u4F5C");
      if (!["prompt", "error"].includes(promptRecord.stage)) return failure(res, "plan-not-prompt", "\u8FD9\u6761 Plan \u63D0\u793A\u5DF2\u5904\u7406");
      const target = resolvePlanTarget(cwdOf(session), body.path);
      if (!target.ok) return failure(res, "invalid-path", target.message);
      putPlan(entry, {
        turn: promptRecord.turn,
        stage: "generating",
        targetInput: target.target.input,
        createdAt: promptRecord.createdAt,
        updatedAt: Date.now()
      });
      entry.pendingPlan = { target: target.target, targetInput: target.target.input, baselineSeq: session.seq, expectedTurn: null, createdAt: Date.now() };
      store.save();
      try {
        agent.followup(pluginMessage(planRequestMessage()));
      } catch (error) {
        entry.pendingPlan = null;
        putPlan(entry, { ...promptRecord, stage: "error", error: `\u53D1\u9001\u751F\u6210\u8BF7\u6C42\u5931\u8D25\uFF1A${error?.message ?? error}` });
        store.save();
        return failure(res, "send-failed", `\u53D1\u9001\u751F\u6210\u8BF7\u6C42\u5931\u8D25\uFF1A${error?.message ?? error}`, 500);
      }
      success(res, publicState(sessionId));
    },
    "POST plan/execute": async (req, res) => {
      const body = await readJsonBody(req);
      const sessionId = bodySession(body);
      const session = sessionId ? getSession(sessionId) : null;
      if (!session) return failure(res, "session-not-found", "\u627E\u4E0D\u5230\u8FD9\u4E2A\u4F1A\u8BDD", 404);
      const turn = Number(body.turn);
      if (!Number.isInteger(turn)) return failure(res, "bad-request", "\u7F3A\u5C11 Plan \u6240\u5C5E\u7684 turn");
      const entry = store.forSession(sessionId);
      const plan = findPlan(entry, turn);
      if (!plan || plan.stage !== "ready" || typeof plan.path !== "string") return failure(res, "plan-not-ready", "Plan \u5C1A\u672A\u751F\u6210\u5B8C\u6210");
      const preset = pickRestorePreset(session, entry);
      if (preset === null) return failure(res, "no-preset", "\u627E\u4E0D\u5230\u53EF\u7528\u4E8E\u6267\u884C\u7684\u6743\u9650\u9884\u8BBE\uFF0C\u8BF7\u624B\u52A8\u5207\u6362\u5230\u5DE5\u4F5C\u533A\u5199\u5165\u540E\u518D\u6267\u884C");
      const agent = getAgent(sessionId);
      if (!agent) return failure(res, "no-agent", "\u8FD9\u4E2A\u4F1A\u8BDD\u5F53\u524D\u6CA1\u6709\u53EF\u7528\u7684 Agent", 409);
      const switched = switchToPreset(sessionId, preset);
      if (!switched.ok) return failure(res, "mode-switch-failed", switched.message);
      refreshAgentScope(agent);
      try {
        agent.followup(pluginMessage(planExecuteMessage(plan.path)));
      } catch (error) {
        return failure(res, "send-failed", `Plan \u5DF2\u5C31\u7EEA\uFF0C\u4F46\u53D1\u9001\u6267\u884C\u6D88\u606F\u5931\u8D25\uFF1A${error?.message ?? error}`, 500);
      }
      entry.plans = planList(entry).filter((item) => item.turn !== turn);
      entry.prePlanPreset = null;
      store.save();
      success(res, publicState(sessionId));
    },
    "POST plan/dismiss": async (req, res) => {
      const body = await readJsonBody(req);
      const sessionId = bodySession(body);
      if (!sessionId || !getSession(sessionId)) return failure(res, "session-not-found", "\u627E\u4E0D\u5230\u8FD9\u4E2A\u4F1A\u8BDD", 404);
      const turn = Number(body.turn);
      if (!Number.isInteger(turn)) return failure(res, "bad-request", "\u7F3A\u5C11 Plan \u6240\u5C5E\u7684 turn");
      const entry = store.forSession(sessionId);
      entry.plans = planList(entry).filter((plan) => plan.turn !== turn);
      store.save();
      success(res, publicState(sessionId));
    }
  };
  for (const [key, handler] of Object.entries(handlers)) {
    const hasMethod = key.includes(" ");
    const [method, name2] = hasMethod ? key.split(" ") : [null, key];
    ctx.effect(() => ctx.webServer.register({
      kind: "exact",
      path: `${ROUTE_PREFIX}${name2}`,
      handler: async (req, res) => {
        try {
          if (hasMethod && (req.method ?? "GET").toUpperCase() !== method) return failure(res, "method-not-allowed", "method not allowed", 405);
          await handler(req, res);
        } catch (error) {
          ctx.logger?.warn?.("dsh-mission-control: route %s failed: %o", name2, error);
          if (!res.headersSent) failure(res, "internal", error?.message ?? String(error), 500);
        }
      }
    }), `dsh-mission-control: route ${name2}`);
  }
  restoreArmedTimersOnLoad();
  ctx.effect(() => () => {
    disposed = true;
    for (const [agent] of agentRuntime) detachAgent(agent);
    for (const sessionId of runtimes.keys()) clearTimers(sessionId);
    store.close();
  }, "dsh-mission-control: teardown");
  ctx.logger?.info?.("dsh-mission-control: mission routes and guards registered");
}
export {
  DEFAULT_STATE_DIRECTORY,
  ROUTE_PREFIX,
  TOOL_NAME,
  apply,
  inject,
  name
};
