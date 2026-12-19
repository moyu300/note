<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { getPost } from '../utils/posts'

const route = useRoute()
const post = computed(() => getPost(route.params.slug as string))
const toc = computed(() => post.value?.toc ?? [])

const postBody = ref<HTMLElement | null>(null)
const activeId = ref('')
let headings: HTMLElement[] = []
let scrollFrame = 0

function updateActive() {
  if (headings.length === 0) {
    activeId.value = ''
    return
  }

  const threshold = 120
  let current = headings[0]!.id
  for (const heading of headings) {
    if (heading.getBoundingClientRect().top <= threshold) {
      current = heading.id
    } else {
      break
    }
  }

  const atBottom =
    window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2
  if (atBottom) {
    current = headings[headings.length - 1]!.id
  }

  activeId.value = current
}

function onScroll() {
  if (scrollFrame) return
  scrollFrame = requestAnimationFrame(() => {
    scrollFrame = 0
    updateActive()
  })
}

function collectHeadings() {
  headings = Array.from(
    postBody.value?.querySelectorAll<HTMLElement>('h2[id], h3[id]') ?? []
  )
  updateActive()
}

function scrollToHeading(id: string, smooth = true) {
  const target = document.getElementById(id)
  if (!target) return

  const top = target.getBoundingClientRect().top + window.scrollY - 88
  window.scrollTo({ top, behavior: smooth ? 'smooth' : 'auto' })
  history.replaceState(null, '', `${location.pathname}${location.search}#${id}`)
  activeId.value = id
}

function onTocClick(id: string, event: MouseEvent) {
  event.preventDefault()
  scrollToHeading(id)

  const details = (event.currentTarget as HTMLElement | null)?.closest('details')
  if (details) details.removeAttribute('open')
}

async function syncWithRoute() {
  await nextTick()

  const hash = location.hash.slice(1)
  if (hash) {
    scrollToHeading(decodeURIComponent(hash), false)
  } else {
    window.scrollTo({ top: 0 })
  }
  collectHeadings()
}

watch(
  () => route.params.slug,
  () => {
    void syncWithRoute()
  }
)

onMounted(() => {
  window.addEventListener('scroll', onScroll, { passive: true })
  window.addEventListener('resize', onScroll, { passive: true })
  void syncWithRoute()
})

onBeforeUnmount(() => {
  window.removeEventListener('scroll', onScroll)
  window.removeEventListener('resize', onScroll)
  if (scrollFrame) cancelAnimationFrame(scrollFrame)
})
</script>

<template>
  <div class="post-page" :class="{ 'no-toc': !post || toc.length === 0 }">
    <article v-if="post" class="post-article">
      <details v-if="toc.length" class="toc-mobile">
        <summary>文章目录</summary>
        <ul class="toc-mobile-list">
          <li v-for="item in toc" :key="item.id" :class="`toc-level-${item.level}`">
            <a
              :href="`#${item.id}`"
              :class="{ active: activeId === item.id }"
              :aria-current="activeId === item.id ? 'location' : undefined"
              @click="onTocClick(item.id, $event)"
            >{{ item.text }}</a>
          </li>
        </ul>
      </details>

      <header class="post-header">
        <time class="post-date" :datetime="post.date">{{ post.date }}</time>
        <h1>{{ post.title }}</h1>
        <div v-if="post.description" class="post-subtitle">{{ post.description }}</div>
      </header>
      <div ref="postBody" class="post-body" v-html="post.html" />
      <footer class="post-footer">
        <div class="footer-line"></div>
        <nav class="footer-nav">
          <router-link to="/" class="back-link">&larr; 返回列表</router-link>
        </nav>
      </footer>
    </article>

    <aside v-if="post && toc.length" class="toc-sidebar">
      <nav class="toc" aria-label="文章目录">
        <p class="toc-title">目录</p>
        <ul class="toc-list">
          <li v-for="item in toc" :key="item.id" :class="`toc-level-${item.level}`">
            <a
              class="toc-link"
              :class="{ active: activeId === item.id }"
              :href="`#${item.id}`"
              :aria-current="activeId === item.id ? 'location' : undefined"
              @click="onTocClick(item.id, $event)"
            >{{ item.text }}</a>
          </li>
        </ul>
      </nav>
    </aside>

    <div v-if="!post" class="not-found">
      <p class="nf-code">404</p>
      <p>文章未找到</p>
      <router-link to="/">返回首页</router-link>
    </div>
  </div>
</template>

<style scoped>
.post-page {
  display: grid;
  grid-template-columns: minmax(0, 780px) 220px;
  gap: 3.5rem;
  align-items: start;
  max-width: 1120px;
  margin: 0 auto;
  padding: 3rem 2rem 5rem;
}

.post-page.no-toc {
  grid-template-columns: minmax(0, 780px);
  max-width: 860px;
  justify-content: center;
}

.post-article {
  min-width: 0;
}

/* TOC Mobile */
.toc-mobile {
  display: none;
  margin-bottom: 2rem;
  padding: 0.8rem 1rem;
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: var(--radius);
}

.toc-mobile summary {
  cursor: pointer;
  font-family: var(--font-mono);
  font-size: 0.78rem;
  letter-spacing: 0.08em;
  color: var(--text-muted);
  user-select: none;
  transition: color 0.2s;
}

.toc-mobile summary:hover {
  color: var(--accent);
}

.toc-mobile-list {
  list-style: none;
  margin: 0.7rem 0 0;
  padding: 0;
}

.toc-mobile-list li {
  margin: 0;
}

.toc-mobile-list a {
  display: block;
  padding: 0.3rem 0;
  font-size: 0.9rem;
  line-height: 1.45;
  color: var(--text-muted);
  text-decoration: none;
}

.toc-mobile-list a:hover,
.toc-mobile-list a.active {
  color: var(--accent);
}

.toc-mobile-list .toc-level-3 a {
  padding-left: 1rem;
  font-size: 0.85rem;
}

/* TOC Sidebar */
.toc-sidebar {
  position: sticky;
  top: 6.5rem;
  align-self: start;
  max-height: calc(100vh - 8.5rem);
  overflow-y: auto;
  padding-right: 0.25rem;
}

.toc-sidebar::-webkit-scrollbar {
  width: 4px;
}

.toc-sidebar::-webkit-scrollbar-thumb {
  background: var(--border);
  border-radius: 2px;
}

.toc-title {
  font-family: var(--font-mono);
  font-size: 0.72rem;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--text-muted);
  margin-bottom: 0.7rem;
}

.toc-list {
  list-style: none;
  margin: 0;
  padding: 0 0 0 0.9rem;
  border-left: 1px solid var(--border);
}

.toc-list li {
  margin: 0;
}

.toc-link {
  position: relative;
  display: block;
  padding: 0.22rem 0;
  font-family: var(--font-body);
  font-size: 0.84rem;
  line-height: 1.45;
  color: var(--text-muted);
  text-decoration: none;
  transition: color 0.2s ease;
}

.toc-link::before {
  content: '';
  position: absolute;
  left: -0.9rem;
  top: 0.32rem;
  bottom: 0.32rem;
  width: 2px;
  border-radius: 1px;
  background: transparent;
  transition: background 0.2s ease;
}

.toc-link:hover {
  color: var(--text);
}

.toc-link.active {
  color: var(--accent);
  font-weight: 500;
}

.toc-link.active::before {
  background: var(--accent);
}

.toc-level-3 .toc-link {
  padding-left: 0.85rem;
  font-size: 0.8rem;
}

/* Header */
.post-header {
  margin-bottom: 2.5rem;
  text-align: center;
}

.post-date {
  font-family: var(--font-mono);
  font-size: 0.8rem;
  color: var(--accent);
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.post-header h1 {
  font-family: var(--font-display);
  font-size: 2.5rem;
  font-weight: 700;
  line-height: 1.2;
  color: var(--text);
  margin: 0.6rem 0 0.8rem;
  letter-spacing: -0.015em;
}

.post-subtitle {
  font-size: 1.05rem;
  color: var(--text-muted);
  font-style: italic;
  max-width: 480px;
  margin: 0 auto;
}

/* Footer */
.post-footer {
  margin-top: 4rem;
  text-align: center;
}

.footer-line {
  width: 40px;
  height: 2px;
  background: var(--accent);
  margin: 0 auto 1.5rem;
  border-radius: 1px;
}

.back-link {
  font-size: 0.9rem;
  color: var(--text-muted);
  text-decoration: none;
  transition: color 0.2s;
  font-family: var(--font-body);
}

.back-link:hover {
  color: var(--accent);
}

.footer-nav {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.6rem;
}

/* 404 */
.not-found {
  grid-column: 1 / -1;
  text-align: center;
  padding: 6rem 0;
  color: var(--text-muted);
}

.nf-code {
  font-family: var(--font-display);
  font-size: 5rem;
  color: var(--text-faint);
  margin-bottom: 0.5rem;
  font-weight: 700;
}

@media (max-width: 1024px) {
  .post-page {
    grid-template-columns: minmax(0, 780px);
    justify-content: center;
    max-width: 860px;
  }

  .toc-sidebar {
    display: none;
  }

  .toc-mobile {
    display: block;
  }
}

@media (max-width: 640px) {
  .post-page {
    padding: 2rem 1.25rem 4rem;
  }

  .post-header h1 {
    font-size: 2rem;
  }
}
</style>
