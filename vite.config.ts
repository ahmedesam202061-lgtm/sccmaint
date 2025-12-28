

import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  // Fix: Cast process to any to resolve 'cwd' property not found error on the Process type in the Node environment
  const env = loadEnv(mode, (process as any).cwd(), '');
  
  // Fix: Obtain the API_KEY exclusively from environment variables as per Gemini API guidelines.
  // Removed hardcoded fallback key to ensure the key is only sourced from the pre-configured environment.
  const apiKey = env.API_KEY;

  return {
    plugins: [react()],
    define: {
      // Define process.env.API_KEY for the client-side execution context
      'process.env.API_KEY': JSON.stringify(apiKey)
    },
    build: {
      outDir: 'dist',
      sourcemap: false
    }
  };
});
