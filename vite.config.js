import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server: {
    port: 5174,
    strictPort: false
  },
  build: {
    // 兼容舊款 LG webOS／Tizen 電視瀏覽器（Chromium 79 / Safari 13 級別）
    target: ['es2019', 'chrome79', 'safari13'],
    cssTarget: 'chrome79',
    minify: false,
    sourcemap: false
  }
});
