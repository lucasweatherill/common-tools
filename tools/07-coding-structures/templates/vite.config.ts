import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Pin the port per product so two dev servers on one machine never collide.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { dedupe: ['react', 'react-dom'] },   // linked shared packages must share one React
  server: { port: 5173 /* change per product */, fs: { allow: ['..'] } },   // allow reading the sibling shared packages
});
