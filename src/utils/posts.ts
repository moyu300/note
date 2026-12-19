import MarkdownIt from 'markdown-it'
import hljs from 'highlight.js'
import { parseFrontmatter, parseMeta } from './frontmatter'

export interface PostMeta {
  slug: string
  title: string
  date: string
  description: string
}

export interface TocItem {
  id: string
  text: string
  level: number
}

export interface Post extends PostMeta {
  html: string
  toc: TocItem[]
}

interface RenderEnv {
  toc: TocItem[]
  headingCounts: Record<string, number>
}

interface InlineToken {
  content: string
  children?: Array<{ type: string; content: string }> | null
}

function inlineText(token: InlineToken | undefined): string {
  if (!token) return ''
  if (!token.children) return token.content
  return token.children
    .filter((child) => child.type === 'text' || child.type === 'code_inline' || child.type === 'image')
    .map((child) => child.content)
    .join('')
}

function headingSlug(text: string): string {
  const slug = text
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
  return slug || 'section'
}

const md = new MarkdownIt({
  html: true,
  linkify: true,
  typographer: true,
  highlight(str: string, lang: string): string {
    if (lang && hljs.getLanguage(lang)) {
      return `<pre class="hljs"><code>${hljs.highlight(str, { language: lang, ignoreIllegals: true }).value}</code></pre>`
    }
    return `<pre class="hljs"><code>${md.utils.escapeHtml(str)}</code></pre>`
  },
})

// 给 h2/h3 生成唯一 id，并收集成文章目录
md.renderer.rules.heading_open = (tokens, idx, options, env, self) => {
  const token = tokens[idx]!
  const level = token.tag === 'h2' ? 2 : token.tag === 'h3' ? 3 : 0

  if (level) {
    const renderEnv = env as RenderEnv
    const text = inlineText(tokens[idx + 1])
    const base = headingSlug(text)
    const used = renderEnv.headingCounts[base] ?? 0
    renderEnv.headingCounts[base] = used + 1
    const id = used === 0 ? base : `${base}-${used}`

    token.attrSet('id', id)
    renderEnv.toc.push({ id, text, level })
  }

  return self.renderToken(tokens, idx, options)
}

const rawPosts = import.meta.glob('../posts/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>

function slugify(filename: string): string {
  return filename.split('/').pop()?.replace(/\.md$/, '') ?? ''
}

// import.meta.glob 的 key 形如 ../posts/xxx.md，转成日志里更直观的 src/posts/xxx.md
function sourcePath(filepath: string): string {
  return filepath.replace(/^\.\.\//, 'src/')
}

function readPost(filepath: string, raw: string) {
  const source = sourcePath(filepath)
  const { data, content } = parseFrontmatter(raw, source)
  return { slug: slugify(filepath), ...parseMeta(data, source), content }
}

export function getAllPosts(): PostMeta[] {
  return Object.entries(rawPosts)
    .map(([filepath, raw]) => {
      const { slug, title, date, description } = readPost(filepath, raw)
      return { slug, title, date, description }
    })
    .sort((a, b) => b.date.localeCompare(a.date))
}

export function getPost(slug: string): Post | null {
  const filepath = Object.keys(rawPosts).find((fp) => slugify(fp) === slug)
  if (!filepath) return null

  const { title, date, description, content } = readPost(filepath, rawPosts[filepath]!)
  const env: RenderEnv = { toc: [], headingCounts: {} }
  const html = md.render(content, env)
  return {
    slug,
    title,
    date,
    description,
    html,
    toc: env.toc,
  }
}
