import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

declare const process: { env: Record<string, string | undefined> };

const geminiKey = process.env.Gemini || process.env.GEMINI_API_KEY || '';

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api/ai/model': {
        target: 'https://generativelanguage.googleapis.com',
        changeOrigin: true,
        headers: geminiKey ? { 'x-goog-api-key': geminiKey } : undefined,
        rewrite: (path) => {
          const match = /[?&]model=([^&]+)/.exec(path);
          const model = match ? decodeURIComponent(match[1]) : '';
          return `/v1beta/models/${model}:generateContent`;
        },
      },
    },
  },
});
