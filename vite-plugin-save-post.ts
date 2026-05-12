import type { Plugin, ViteDevServer } from 'vite'
import { writeFileSync, existsSync, mkdirSync, unlinkSync } from 'node:fs'
import { join } from 'node:path'

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9一-鿿\-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    || 'untitled'
}

export function savePostPlugin(): Plugin {
  return {
    name: 'save-post',
    configureServer(server: ViteDevServer) {
      server.middlewares.use('/api/save-post', (req, res) => {
        if (req.method !== 'POST') {
          res.writeHead(405)
          res.end('Method Not Allowed')
          return
        }

        let body = ''
        req.on('data', (chunk: Buffer) => { body += chunk.toString() })
        req.on('end', () => {
          try {
            const { title, content, oldSlug, date } = JSON.parse(body)
            if (!title || !content) {
              res.writeHead(400, { 'Content-Type': 'application/json' })
              res.end(JSON.stringify({ error: 'title and content required' }))
              return
            }

            const slug = slugify(title)
            const postsDir = join(process.cwd(), 'src', 'posts')
            if (!existsSync(postsDir)) mkdirSync(postsDir, { recursive: true })

            const frontmatter = `---
title: ${title}
date: ${date || new Date().toISOString().slice(0, 10)}
description:
---
`
            const newPath = join(postsDir, `${slug}.md`)

            // If slug changed from old, delete old file
            if (oldSlug && oldSlug !== slug) {
              const oldPath = join(postsDir, `${oldSlug}.md`)
              if (existsSync(oldPath)) unlinkSync(oldPath)
            }

            writeFileSync(newPath, frontmatter + content, 'utf-8')

            res.writeHead(200, { 'Content-Type': 'application/json' })
            res.end(JSON.stringify({ ok: true, slug }))
          } catch (e: any) {
            res.writeHead(500, { 'Content-Type': 'application/json' })
            res.end(JSON.stringify({ error: e.message }))
          }
        })
      })
    },
  }
}
