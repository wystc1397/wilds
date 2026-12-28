export default {
  base: './',
  build: {
    target: 'es2022',
    outDir: 'art.local/preview',
    rollupOptions: { input: 'studio.html' },
  },
}
