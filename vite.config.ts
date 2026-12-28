import { defineConfig } from 'vite'
export default defineConfig({
  base: './',
  build: {
    outDir: 'preview-dist',
    target: 'es2022',
    rollupOptions: { output: { manualChunks: { three: ['three'] } } },
  },
})
