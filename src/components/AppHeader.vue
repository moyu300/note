<script setup lang="ts">
</script>

<template>
  <header class="site-header">
    <div class="container">
      <router-link to="/" class="site-title">
        <span class="title-mark">§</span>
        我的博客
      </router-link>
      <nav class="nav-links">
        <router-link to="/">文章列表</router-link>
        <router-link to="/write" class="nav-write">发表文章</router-link>
      </nav>
    </div>
  </header>
</template>

<style scoped>
.site-header {
  padding: 1.5rem 0;
  border-bottom: 1px solid var(--border);
  background: var(--bg-card);
  position: sticky;
  top: 0;
  z-index: 10;
  backdrop-filter: blur(12px);
  background: rgba(250, 247, 242, 0.85);
}

.site-header .container {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
}

.site-title {
  font-family: var(--font-display);
  font-size: 1.35rem;
  font-weight: 700;
  color: var(--text);
  text-decoration: none;
  letter-spacing: -0.01em;
  display: flex;
  align-items: center;
  gap: 0.35rem;
}

.title-mark {
  color: var(--accent);
  font-size: 1.1rem;
}

.nav-links {
  display: flex;
  gap: 1.8rem;
  align-items: baseline;
}

.nav-links a {
  color: var(--text-muted);
  text-decoration: none;
  font-size: 0.92rem;
  font-family: var(--font-body);
  transition: color 0.2s ease;
  position: relative;
}

.nav-links a::after {
  content: '';
  position: absolute;
  bottom: -4px;
  left: 0;
  width: 0;
  height: 1.5px;
  background: var(--accent);
  transition: width 0.25s ease;
}

.nav-links a:hover::after,
.nav-links a.router-link-active::after {
  width: 100%;
}

.nav-links a:hover,
.nav-links a.router-link-active {
  color: var(--text);
}

.nav-write {
  color: var(--accent) !important;
  font-weight: 500;
}
</style>
