import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  worker: { format: 'es' }, // le détourage (src/lib/cutout.worker.js) charge son moteur en module
  optimizeDeps: { include: ['onnxruntime-web/wasm'] },
});
