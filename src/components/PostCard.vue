<script setup lang="ts">
import type { PostMeta } from '../utils/posts'

defineProps<{
  post: PostMeta
}>()
</script>

<template>
  <article class="post-card">
    <router-link :to="`/post/${post.slug}`" class="card-link">
      <time class="post-date" :datetime="post.date">{{ post.date }}</time>
      <h2 class="post-title">{{ post.title }}</h2>
      <p v-if="post.description" class="post-desc">{{ post.description }}</p>
      <span class="read-more">阅读 &rarr;</span>
    </router-link>
  </article>
</template>

<style scoped>
.post-card {
  position: relative;
}

.card-link {
  display: block;
  padding: 1.6rem 1.5rem;
  border-radius: var(--radius);
  text-decoration: none;
  color: inherit;
  transition: background 0.2s ease, transform 0.2s ease;
  border: 1px solid transparent;
}

.card-link:hover {
  background: var(--bg-card);
  border-color: var(--border);
  transform: translateX(4px);
}

.post-date {
  font-family: var(--font-mono);
  font-size: 0.78rem;
  color: var(--accent);
  letter-spacing: 0.04em;
  text-transform: uppercase;
}

.post-title {
  font-family: var(--font-display);
  font-size: 1.4rem;
  font-weight: 700;
  color: var(--text);
  margin: 0.3rem 0 0.45rem;
  line-height: 1.3;
  letter-spacing: -0.01em;
}

.post-desc {
  color: var(--text-muted);
  font-size: 0.95rem;
  line-height: 1.65;
  margin: 0;
}

.read-more {
  display: inline-block;
  margin-top: 0.8rem;
  font-size: 0.85rem;
  font-family: var(--font-body);
  color: var(--accent);
  font-weight: 500;
  opacity: 0;
  transform: translateX(-8px);
  transition: opacity 0.2s ease, transform 0.2s ease;
}

.card-link:hover .read-more {
  opacity: 1;
  transform: translateX(0);
}
</style>
