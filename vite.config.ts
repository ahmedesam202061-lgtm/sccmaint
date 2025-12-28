

import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  // تحميل متغيرات البيئة من النظام أو ملف .env
  // Fix: Cast process to any to resolve "Property 'cwd' does not exist on type 'Process'" error in Node.js environment
  const env = loadEnv(mode, (process as any).cwd(), '');
  
  return {
    plugins: [react()],
    define: {
      // ضمان توفر API_KEY في الكود البرمجي للمتصفح
      'process.env.API_KEY': JSON.stringify(env.API_KEY)
    },
    build: {
      outDir: 'dist',
      sourcemap: false,
      // تحسين معالجة الأخطاء أثناء البناء
      chunkSizeWarningLimit: 1600,
    }
  };
});