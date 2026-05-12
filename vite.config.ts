import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { savePostPlugin } from './vite-plugin-save-post'

export default defineConfig({
  base: '/note/',
  plugins: [vue(), savePostPlugin()],
  assetsInclude: ['**/*.md'],
})
