import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath, URL } from 'node:url';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  server: {
    // Local dev has no /api functions, so forward them to the deployed site.
    proxy: { '/api': { target: 'https://ticket-portal-lac.vercel.app', changeOrigin: true } },
  },
});
