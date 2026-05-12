<script setup lang="ts">
import { useRoute } from 'vue-router'
import { getPost } from '../utils/posts'

const route = useRoute()
const post = getPost(route.params.slug as string)
</script>

<template>
  <div class="post-page">
    <template v-if="post">
      <header class="post-header">
        <time class="post-date" :datetime="post.date">{{ post.date }}</time>
        <h1>{{ post.title }}</h1>
        <div v-if="post.description" class="post-subtitle">{{ post.description }}</div>
      </header>
      <div class="post-body" v-html="post.html" />
      <footer class="post-footer">
        <div class="footer-line"></div>
        <nav class="footer-nav">
          <router-link :to="`/write/${post.slug}`" class="edit-link">编辑此文</router-link>
          <span class="footer-sep">&middot;</span>
          <router-link to="/" class="back-link">&larr; 返回列表</router-link>
        </nav>
      </footer>
    </template>
    <div v-else class="not-found">
      <p class="nf-code">404</p>
      <p>文章未找到</p>
      <router-link to="/">返回首页</router-link>
    </div>
  </div>
</template>

<style scoped>
.post-page {
  padding-top: 3rem;
  padding-bottom: 5rem;
  max-width: 780px;
  margin: 0 auto;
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

.edit-link {
  font-size: 0.9rem;
  color: var(--accent);
  text-decoration: none;
  font-family: var(--font-body);
  font-weight: 500;
  transition: color 0.2s;
}

.edit-link:hover {
  color: var(--accent-hover);
}

.footer-sep {
  color: var(--text-faint);
}

/* 404 */
.not-found {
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
</style>
