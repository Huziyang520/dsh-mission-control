/**
 * Plan file path validation and writing. A browser-provided path is data,
 * not an instruction: it is normalized, checked for a usable directory and
 * written only after the user presses the Plan confirmation button.
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const INVALID_FILENAME = /[<>:"/\\|?*\u0000-\u001f]/g

export function defaultPlanDirectory(cwd) {
  return path.join(typeof cwd === 'string' && cwd !== '' ? cwd : process.cwd(), 'plans')
}

function stripQuotes(value) {
  const text = String(value ?? '').trim()
  if (text.length >= 2 && ((text.startsWith('"') && text.endsWith('"')) || (text.startsWith("'") && text.endsWith("'")))) {
    return text.slice(1, -1).trim()
  }
  return text
}

function expandHome(value) {
  if (value === '~') return os.homedir()
  if (value.startsWith('~/') || value.startsWith('~\\')) return path.join(os.homedir(), value.slice(2))
  return value
}

/** Ensure an existing directory is writable; creates it recursively when absent. */
function ensureDirectory(directory) {
  try {
    const stat = fs.statSync(directory)
    if (!stat.isDirectory()) return { ok: false, message: `路径无效：${directory} 不是文件夹` }
  } catch (error) {
    if (error?.code !== 'ENOENT') {
      return { ok: false, message: `路径无效：${error?.message ?? String(error)}` }
    }
    try {
      fs.mkdirSync(directory, { recursive: true })
    } catch (nested) {
      return { ok: false, message: `路径无效：无法创建文件夹（${nested?.code ?? nested?.message ?? nested}）` }
    }
  }
  try {
    fs.accessSync(directory, fs.constants.W_OK | fs.constants.R_OK)
  } catch (error) {
    return { ok: false, message: `路径无效：没有写入权限（${error?.code ?? 'EACCES'}）` }
  }
  return { ok: true }
}

/**
 * Validate a user-entered destination. Directory mode chooses a filename from
 * the Plan's first heading later; `.md` mode uses the exact file name.
 */
export function resolvePlanTarget(cwd, inputPath) {
  let raw = stripQuotes(inputPath)
  if (raw === '') return { ok: false, message: '路径无效：请填写 Plan 保存路径' }
  raw = expandHome(raw)
  if (raw.includes('\0')) return { ok: false, message: '路径无效：包含非法字符' }
  const absolute = path.isAbsolute(raw) ? path.normalize(raw) : path.resolve(cwd, raw)
  const looksLikeFile = /\.md$/i.test(absolute)
  try {
    if (looksLikeFile) {
      const parent = path.dirname(absolute)
      const ensured = ensureDirectory(parent)
      if (!ensured.ok) return ensured
      if (fs.existsSync(absolute)) {
        const stat = fs.statSync(absolute)
        if (!stat.isFile()) return { ok: false, message: '路径无效：指定的 .md 路径是一个文件夹' }
        return { ok: false, message: '路径无效：目标 .md 文件已存在，请换一个文件名' }
      }
      return { ok: true, target: { mode: 'file', input: raw, directory: parent, filePath: absolute } }
    }
    const ensured = ensureDirectory(absolute)
    if (!ensured.ok) return ensured
    return { ok: true, target: { mode: 'dir', input: raw, directory: absolute } }
  } catch (error) {
    return { ok: false, message: `路径无效：${error?.message ?? String(error)}` }
  }
}

/** Derive a readable filename stem from the Plan's first Markdown heading. */
export function planTitle(markdown) {
  const text = String(markdown ?? '')
  for (const line of text.split(/\r?\n/)) {
    const match = /^\s{0,3}#{1,6}\s+(.+?)\s*#*\s*$/.exec(line)
    if (match) {
      return match[1]
        .replace(/[*_`~\[\]()]/g, '')
        .replace(INVALID_FILENAME, ' ')
        .replace(/\s+/g, ' ')
        .trim()
    }
  }
  return ''
}

/** Strip one surrounding markdown code fence from a model answer. */
export function extractPlanMarkdown(raw) {
  let text = String(raw ?? '').trim()
  const fence = /^```(?:markdown|md)?\s*\r?\n([\s\S]*?)\r?\n```\s*$/i.exec(text)
  if (fence) text = fence[1].trim()
  return text
}

function uniqueFileInDirectory(directory, title) {
  const safeTitle = (title || 'plan').replace(INVALID_FILENAME, ' ').replace(/[. ]+$/g, '').trim().slice(0, 64) || 'plan'
  for (let suffix = 1; suffix < 1000; suffix += 1) {
    const candidate = path.join(directory, suffix === 1 ? `${safeTitle}.md` : `${safeTitle}-${suffix}.md`)
    if (!fs.existsSync(candidate)) return candidate
  }
  return path.join(directory, `plan-${Date.now()}.md`)
}

/** Write a Plan atomically beside its destination and return its final path. */
export function writePlanFile(target, markdown, now = Date.now()) {
  if (target === null || typeof target !== 'object') return { ok: false, message: '没有待保存的 Plan 路径' }
  const text = String(markdown ?? '').trim()
  if (text === '') return { ok: false, message: '模型没有返回可保存的 Plan 内容' }
  try {
    const ensured = ensureDirectory(target.directory)
    if (!ensured.ok) return ensured
    let destination
    if (target.mode === 'file') {
      if (fs.existsSync(target.filePath)) return { ok: false, message: '路径无效：目标 .md 文件已存在，请换一个文件名' }
      destination = target.filePath
    } else {
      destination = uniqueFileInDirectory(target.directory, planTitle(text))
    }
    const temporary = `${destination}.${process.pid}-${now}.tmp`
    fs.writeFileSync(temporary, `${text}\n`, 'utf8')
    fs.renameSync(temporary, destination)
    return { ok: true, path: destination }
  } catch (error) {
    return { ok: false, message: `写入 Plan 失败：${error?.message ?? String(error)}` }
  }
}

export function planRequestMessage() {
  return [
    '请生成一份详细、可执行的 Plan，供我保存为 Markdown 文件。',
    '要求：只输出完整 Plan 的 Markdown 正文（以一级标题开头），不要写解释、前言、后续询问或代码围栏。',
    'Plan 需要包含：目标与范围、前置条件、逐步执行步骤、验证方式、风险与回滚。',
    '当前是「仅Plan」模式：不要调用任何修改文件的工具，也不要执行命令。',
  ].join('\n')
}

export function planExecuteMessage(filePath) {
  return `请按刚生成的 Plan 文件执行：${filePath}\n请先读取该 Plan，然后按步骤实施、验证并汇报结果。`
}
