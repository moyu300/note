<script setup lang="ts">
import { getAllPosts } from '../utils/posts'
import PostCard from '../components/PostCard.vue'

const posts = getAllPosts()
</script>

<template>
  <div class="home-page">
    <section class="hero">
      <p class="hero-greeting">欢迎来到</p>
      <h1 class="hero-title">我的博客</h1>
      <p class="hero-desc">
        记录思考、技术与生活。每篇文章都是一次安静的对话。
      </p>
    </section>

    <section class="post-list">
      <div class="list-header">
        <span class="list-line"></span>
        <span class="list-label">文章</span>
      </div>
      <p v-if="posts.length === 0" class="empty">还没有文章，<router-link to="/write">写一篇吧</router-link>。</p>
      <div v-else class="cards">
        <PostCard v-for="(post, i) in posts" :key="post.slug" :post="post" :style="{ animationDelay: `${i * 0.08}s` }" />
      </div>
    </section>
  </div>
</template>

<style scoped>
.home-page {
  padding-top: 4rem;
}

/* Hero */
.hero {
  margin-bottom: 4rem;
  text-align: center;
}

.hero-greeting {
  font-family: var(--font-mono);
  font-size: 0.8rem;
  color: var(--accent);
  letter-spacing: 0.1em;
  text-transform: uppercase;
  margin-bottom: 0.8rem;
}

.hero-title {
  font-family: var(--font-display);
  font-size: 3.2rem;
  font-weight: 700;
  color: var(--text);
  line-height: 1.15;
  letter-spacing: -0.02em;
  margin-bottom: 1rem;
}

.hero-desc {
  font-size: 1.05rem;
  color: var(--text-muted);
  max-width: 420px;
  margin: 0 auto;
  font-style: italic;
  line-height: 1.6;
}

/* Post list */
.list-header {
  display: flex;
  align-items: center;
  gap: 0.8rem;
  margin-bottom: 0.5rem;
}

.list-line {
  width: 24px;
  height: 2px;
  background: var(--accent);
  border-radius: 1px;
}

.list-label {
  font-family: var(--font-mono);
  font-size: 0.75rem;
  color: var(--text-muted);
  text-transform: uppercase;
  letter-spacing: 0.1em;
}

.cards {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.empty {
  color: var(--text-faint);
  font-style: italic;
  padding: 2rem 0;
}

/* Card stagger */
.cards > :deep(.post-card) {
  animation: cardIn 0.5s ease both;
}

@keyframes cardIn {
  from {
    opacity: 0;
    transform: translateY(16px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}
</style>
