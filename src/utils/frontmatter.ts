export interface PostFields {
  title: string
  date: string
  description: string
}

interface ParsedFrontmatter {
  data: Record<string, string>
  content: string
}

const FRONTMATTER_RE = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)([\s\S]*)$/
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

/**
 * 解析文件开头的 --- 元信息块。
 * 出错时抛出带文件名的错误，而不是静默使用默认值。
 */
export function parseFrontmatter(raw: string, source: string): ParsedFrontmatter {
  // 去掉 UTF-8 BOM，否则开头的 --- 匹配不上
  const text = raw.charCodeAt(0) === 0xfeff ? raw.slice(1) : raw
  const match = text.match(FRONTMATTER_RE)
  if (!match) {
    throw new Error(`文章 ${source} 缺少 frontmatter 块，文件开头应为 --- 包裹的 title、date 等字段`)
  }

  const data: Record<string, string> = {}
  const lines = match[1]!.split(/\r?\n/)

  lines.forEach((line, index) => {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) return

    const sep = line.indexOf(':')
    if (sep === -1) {
      throw new Error(`文章 ${source} frontmatter 第 ${index + 1} 行格式错误，应为 "键: 值"：${trimmed}`)
    }

    const key = line.slice(0, sep).trim()
    if (!key) {
      throw new Error(`文章 ${source} frontmatter 第 ${index + 1} 行缺少字段名：${trimmed}`)
    }
    data[key] = unquote(line.slice(sep + 1).trim())
  })

  return { data, content: match[2]! }
}

/**
 * 校验并提取文章元信息：title、date 必填，date 必须是真实存在的 YYYY-MM-DD。
 */
export function parseMeta(data: Record<string, string>, source: string): PostFields {
  const title = data.title?.trim()
  if (!title) {
    throw new Error(`文章 ${source} 缺少必填字段 title`)
  }

  const date = data.date?.trim()
  if (!date) {
    throw new Error(`文章 ${source} 缺少必填字段 date（格式 YYYY-MM-DD）`)
  }
  if (!DATE_RE.test(date)) {
    throw new Error(`文章 ${source} 的 date "${date}" 格式错误，应为 YYYY-MM-DD`)
  }

  // 用往返转换排除 2026-02-30 这类「格式对但日期不存在」的值
  const parsed = new Date(`${date}T00:00:00Z`)
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
    throw new Error(`文章 ${source} 的 date "${date}" 不是合法日期`)
  }

  return {
    title,
    date,
    description: data.description?.trim() ?? '',
  }
}

function unquote(value: string): string {
  if (value.length >= 2) {
    const first = value[0]
    const last = value[value.length - 1]
    if ((first === '"' || first === "'") && first === last) {
      return value.slice(1, -1)
    }
  }
  return value
}
