import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // The client calls /api/* with relative paths. Without this proxy the Vite
    // dev server (5173) 404s every one of them. Run `npm start` at the repo
    // root alongside `npm run dev` so there's something on 3000 to proxy to.
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/test/setup.js',
  },
});
