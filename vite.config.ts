
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  // تحميل متغيرات البيئة بشكل آمن
  const env = loadEnv(mode, (process as any).cwd(), '');
  
  return {
    plugins: [react()],
    define: {
      // حقن متغير البيئة الخاص بـ Gemini API
      'process.env.API_KEY': JSON.stringify(env.API_KEY || '')
    },
    server: {
      port: 3000
    },
    build: {
      outDir: 'dist',
      sourcemap: false,
      // رفع الحد لتجنب التحذير الذي يظهر في Vercel
      chunkSizeWarningLimit: 3000,
      rollupOptions: {
        output: {
          // تقسيم المكتبات الكبيرة لتقليل حجم الملف الواحد
          manualChunks: {
            'vendor-react': ['react', 'react-dom'],
            'vendor-firebase': ['firebase/app', 'firebase/database'],
            'vendor-utils': ['xlsx', 'lucide-react']
          }
        }
      }
    }
  };
});
