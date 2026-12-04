import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { validatePosts } from './scripts/validate-posts'

// dev 启动和 build 前都会执行：有问题的 markdown 直接失败
validatePosts()

export default defineConfig({
  base: '/note/',
  plugins: [vue()],
  assetsInclude: ['**/*.md'],
})
