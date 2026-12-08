import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// Optional dev proxy: set VITE_API_URL=/api to use it and avoid CORS in development.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': { target: 'http://localhost:3000', changeOrigin: true },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    css: false,
  },
});