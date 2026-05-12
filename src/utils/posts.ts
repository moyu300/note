import MarkdownIt from 'markdown-it'
import hljs from 'highlight.js'

export interface PostMeta {
  slug: string
  title: string
  date: string
  description: string
}

export interface Post extends PostMeta {
  content: string
  html: string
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

// Simple frontmatter parser — avoids gray-matter's Node.js dependencies
function parseFrontmatter(raw: string): { data: Record<string, string>; content: string } {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/)
  if (!match) return { data: {}, content: raw }

  const frontBlock = match[1]!
  const content = match[2]!
  const data: Record<string, string> = {}

  for (const line of frontBlock.split('\n')) {
    const sepIndex = line.indexOf(':')
    if (sepIndex === -1) continue
    const key = line.slice(0, sepIndex).trim()
    const val = line.slice(sepIndex + 1).trim()
    if (key) data[key] = val
  }

  return { data, content }
}

const rawPosts = import.meta.glob('../posts/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>

function slugify(filename: string): string {
  return filename.split('/').pop()?.replace(/\.md$/, '') ?? ''
}

export function getAllPosts(): PostMeta[] {
  return Object.entries(rawPosts)
    .map(([filepath, raw]) => {
      const { data } = parseFrontmatter(raw)
      return {
        slug: slugify(filepath),
        title: data.title ?? slugify(filepath),
        date: data.date ? new Date(data.date).toISOString().slice(0, 10) : '1970-01-01',
        description: data.description ?? '',
      }
    })
    .sort((a, b) => (b.date > a.date ? 1 : -1))
}

export function getPost(slug: string): Post | null {
  const filepath = Object.keys(rawPosts).find(
    (fp) => slugify(fp) === slug
  )
  if (!filepath) return null

  const raw = rawPosts[filepath]
  const { data, content } = parseFrontmatter(raw)
  const html = md.render(content)

  return {
    slug,
    title: data.title ?? slug,
    date: data.date ? new Date(data.date).toISOString().slice(0, 10) : '1970-01-01',
    description: data.description ?? '',
    content,
    html,
  }
}
