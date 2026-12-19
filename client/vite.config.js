import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { imagetools } from 'vite-imagetools';

const API_TARGET = process.env.API_PROXY_TARGET || 'http://localhost:5050';

export default defineConfig(({ isSsrBuild }) => ({
  // imagetools: `?w=…&format=avif;webp&as=picture` imports become responsive image sets at build
  // time (src/lib/images.js). Encoded images are cached in node_modules/.cache/imagetools.
  plugins: [react(), imagetools()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  server: {
    port: 5173,
    // The Express API runs on :5050 (5000 is taken by macOS AirPlay); the client always calls relative /api URLs.
    // The API also serves uploaded images (/uploads), so both paths go to it.
    proxy: {
      '/api': { target: API_TARGET, changeOrigin: true },
      '/uploads': { target: API_TARGET, changeOrigin: true },
    },
  },
  build: {
    // Two builds: the browser bundle (dist/client, with a manifest the server uses to add each
    // page's CSS/JS) and the server-rendering entry (dist/server). See server.mjs.
    outDir: isSsrBuild ? 'dist/server' : 'dist/client',
    manifest: !isSsrBuild,
    copyPublicDir: !isSsrBuild,
    target: isSsrBuild ? 'node22' : 'es2022',
    // Images under 4 KB are inlined; everything else gets a content-hashed filename for long-term caching.
    assetsInlineLimit: 4096,
    cssCodeSplit: true,
    rolldownOptions: isSsrBuild ? {} : {
      output: {
        // React + router change rarely; keeping them in their own chunk means app deploys
        // don't invalidate the browser's cached copy of the framework code.
        codeSplitting: {
          groups: [{ name: 'vendor-react', test: /node_modules[\\/](react|react-dom|react-router|scheduler|cookie|set-cookie-parser)[\\/]/, priority: 10 }],
        },
      },
    },
  },
}));
