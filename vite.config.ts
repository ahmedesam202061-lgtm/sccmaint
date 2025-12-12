import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  // Load env file based on `mode` in the current working directory.
  // Set the third parameter to '' to load all env regardless of the `VITE_` prefix.
  // Fix: Cast process to any to avoid TypeScript error "Property 'cwd' does not exist on type 'Process'"
  const env = loadEnv(mode, (process as any).cwd(), '');
  
  return {
    plugins: [react()],
    define: {
      // Instead of replacing the whole process.env, only define the specific key we need.
      // using JSON.stringify is crucial for the replacement to work correctly in the build.
      'process.env.API_KEY': JSON.stringify(env.API_KEY)
    }
  };
});