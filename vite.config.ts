import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  // Load env file based on `mode` in the current working directory.
  const env = loadEnv(mode, (process as any).cwd(), '');
  
  // CRITICAL FIX: Vercel exposes env vars in process.env during build.
  // We must check both the loaded env object (from .env files) and the actual process.env
  // Added the provided key as a specific fallback
  const apiKey = process.env.API_KEY || env.API_KEY || "AIzaSyCPZulMRnzcZ99U4NJSJjI-0w_edLIzSME";

  return {
    plugins: [react()],
    define: {
      // Define global constant replacement for process.env.API_KEY
      // If apiKey is found, verify it's stringified. If not, set to undefined.
      'process.env.API_KEY': apiKey ? JSON.stringify(apiKey) : 'undefined'
    }
  };
});