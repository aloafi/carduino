import { defineConfig } from 'vite';
// تقسيم الحزمة: three و CodeMirror في ملفات مستقلة تتخزن في المتصفح عبر الإصدارات
export default defineConfig({
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return;
          if (id.includes('/three/')) return 'three';
          if (id.includes('@codemirror') || id.includes('@lezer') || id.includes('codemirror')) return 'codemirror';
          return 'vendor';
        },
      },
    },
  },
});
