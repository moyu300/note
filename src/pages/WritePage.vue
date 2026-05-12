<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import MarkdownIt from 'markdown-it'
import hljs from 'highlight.js'
import { getPost } from '../utils/posts'

const route = useRoute()

const isEdit = computed(() => !!route.params.slug)
const editSlug = computed(() => route.params.slug as string | undefined)

const title = ref('')
const content = ref('')
const saving = ref(false)
const message = ref('')

onMounted(() => {
  if (editSlug.value) {
    const post = getPost(editSlug.value)
    if (post) {
      title.value = post.title
      content.value = post.content
    }
  }
})

const md = new MarkdownIt({
  html: true,
  linkify: true,
  highlight(str: string, lang: string): string {
    if (lang && hljs.getLanguage(lang)) {
      return `<pre class="hljs"><code>${hljs.highlight(str, { language: lang, ignoreIllegals: true }).value}</code></pre>`
    }
    return `<pre class="hljs"><code>${md.utils.escapeHtml(str)}</code></pre>`
  },
})

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9一-鿿\-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    || 'untitled'
}

const preview = computed(() => md.render(content.value))

async function savePost() {
  if (!title.value.trim() || !content.value.trim()) {
    message.value = '请填写标题和内容'
    return
  }
  saving.value = true
  message.value = ''

  // Prod: download .md file since there's no backend on GitHub Pages
  if (!import.meta.env.DEV) {
    const date = new Date().toISOString().slice(0, 10)
    const file = `---
title: ${title.value}
date: ${date}
description:
---
${content.value}`
    const blob = new Blob([file], { type: 'text/markdown' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${slugify(title.value)}.md`
    a.click()
    URL.revokeObjectURL(url)
    message.value = '已下载 .md 文件，将其放入 src/posts/ 后提交部署即可。'
    saving.value = false
    return
  }

  // Dev: hit Vite plugin API
  try {
    const post = editSlug.value ? getPost(editSlug.value) : null
    const res = await fetch('/api/save-post', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: title.value,
        content: content.value,
        oldSlug: editSlug.value,
        date: post?.date,
      }),
    })
    const data = await res.json()
    if (data.ok) {
      message.value = isEdit.value ? '文章已更新，刷新页面查看。' : `文章已保存 — ${data.slug}`
      if (!isEdit.value) {
        title.value = ''
        content.value = ''
      }
    } else {
      message.value = `保存失败: ${data.error}`
    }
  } catch (e: any) {
    message.value = '保存失败，确认 dev server 正在运行 (npm run dev)'
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div class="write-page">
    <header class="write-header">
      <h1>{{ isEdit ? '编辑文章' : '写文章' }}</h1>
      <p class="write-desc">
        {{ isEdit ? '修改后保存即可覆盖原文。' : 'Markdown 格式，所见即所得。' }}
      </p>
    </header>

    <input
      v-model="title"
      class="title-input"
      placeholder="文章标题..."
    />

    <div class="editor-body">
      <div class="pane pane-edit">
        <div class="pane-label">编辑</div>
        <textarea
          v-model="content"
          class="editor-textarea"
          placeholder="## 开始写作...&#10;&#10;支持 Markdown 语法。"
        />
      </div>
      <div class="pane pane-preview">
        <div class="pane-label">预览</div>
        <div class="preview-content">
          <div class="post-body" v-html="preview || '<p style=color:var(--text-faint);font-style:italic>在左侧输入内容后，这里将显示预览。</p>'" />
        </div>
      </div>
    </div>

    <div class="actions">
      <button class="btn-save" :disabled="saving" @click="savePost">
        <span v-if="!saving">{{ isEdit ? '保存修改' : '发布文章' }}</span>
        <span v-else>保存中...</span>
      </button>
      <span v-if="message" class="msg" :class="{ 'msg-error': message.includes('失败') || message.includes('未成功') || message.includes('dev server') }">{{ message }}</span>
    </div>
  </div>
</template>

<style scoped>
.write-page {
  padding-top: 3rem;
  padding-bottom: 4rem;
}

.write-header {
  text-align: center;
  margin-bottom: 2rem;
}

.write-header h1 {
  font-family: var(--font-display);
  font-size: 2rem;
  font-weight: 700;
  color: var(--text);
  letter-spacing: -0.01em;
}

.write-desc {
  color: var(--text-muted);
  font-size: 0.95rem;
  margin-top: 0.4rem;
  font-style: italic;
}

.title-input {
  width: 100%;
  font-family: var(--font-display);
  font-size: 1.6rem;
  font-weight: 500;
  padding: 0.8rem 1rem;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  margin-bottom: 1.2rem;
  outline: none;
  background: var(--bg-card);
  color: var(--text);
  transition: border-color 0.2s, box-shadow 0.2s;
}

.title-input::placeholder {
  color: var(--text-faint);
  font-style: italic;
}

.title-input:focus {
  border-color: var(--accent);
  box-shadow: 0 0 0 3px var(--accent-subtle);
}

.editor-body {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1rem;
  min-height: 58vh;
}

.pane {
  display: flex;
  flex-direction: column;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  overflow: hidden;
  background: var(--bg-card);
}

.pane-label {
  font-family: var(--font-mono);
  font-size: 0.7rem;
  color: var(--text-muted);
  text-transform: uppercase;
  letter-spacing: 0.12em;
  padding: 0.6rem 1rem;
  border-bottom: 1px solid var(--border);
  background: var(--bg);
}

.editor-textarea {
  flex: 1;
  width: 100%;
  min-height: 55vh;
  padding: 1rem;
  border: none;
  font-family: var(--font-mono);
  font-size: 0.88rem;
  line-height: 1.8;
  resize: none;
  outline: none;
  background: var(--bg-card);
  color: var(--text);
}

.editor-textarea::placeholder {
  color: var(--text-faint);
}

.preview-content {
  flex: 1;
  padding: 1rem 1.2rem;
  overflow-y: auto;
  max-height: 55vh;
}

.actions {
  margin-top: 1.2rem;
  display: flex;
  align-items: center;
  gap: 1rem;
  flex-wrap: wrap;
}

.btn-save {
  padding: 0.7rem 2rem;
  background: var(--accent);
  color: #fff;
  border: none;
  border-radius: var(--radius);
  font-family: var(--font-body);
  font-size: 0.95rem;
  font-weight: 500;
  cursor: pointer;
  transition: background 0.2s, transform 0.15s;
  letter-spacing: 0.01em;
}

.btn-save:hover {
  background: var(--accent-hover);
  transform: translateY(-1px);
}

.btn-save:active {
  transform: translateY(0);
}

.btn-save:disabled {
  opacity: 0.5;
  cursor: not-allowed;
  transform: none;
}

.msg {
  font-size: 0.88rem;
  color: #6b8e6b;
  font-style: italic;
}

.msg-error {
  color: #c4623c;
}
</style>
