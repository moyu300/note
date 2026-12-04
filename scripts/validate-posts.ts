import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseFrontmatter, parseMeta } from '../src/utils/frontmatter'

/**
 * 构建/启动前校验所有文章的 frontmatter。
 * 有问题直接抛错，让 npm run build（以及 GitHub Actions）失败，避免坏文章上线。
 */
export function validatePosts(): void {
  const postsDir = join(process.cwd(), 'src', 'posts')
  const errors: string[] = []

  for (const file of readdirSync(postsDir)) {
    if (!file.endsWith('.md')) continue

    const source = `src/posts/${file}`
    try {
      const raw = readFileSync(join(postsDir, file), 'utf8')
      const { data } = parseFrontmatter(raw, source)
      parseMeta(data, source)
    } catch (error) {
      errors.push(error instanceof Error ? error.message : String(error))
    }
  }

  if (errors.length > 0) {
    throw new Error(`文章校验失败（${errors.length} 个问题）：\n\n${errors.join('\n\n')}`)
  }
}
