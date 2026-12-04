import MarkdownIt from 'markdown-it'
import hljs from 'highlight.js'
import { parseFrontmatter, parseMeta } from './frontmatter'

export interface PostMeta {
  slug: string
  title: string
  date: string
  description: string
}

export interface Post extends PostMeta {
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
  return {
    slug,
    title,
    date,
    description,
    html: md.render(content),
  }
}
