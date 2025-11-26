import path from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
    extensions: ['.mjs', '.js', '.ts', '.jsx', '.tsx', '.json'],
    dedupe: ['react', 'react-dom', 'react-router-dom'],
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: false,
    // Permitir hosts quando atrás de proxy (Nginx -> upstream "frontend")
    allowedHosts: ['www.avertum.com.br', 'avertum.com.br', 'frontend', 'localhost', '127.0.0.1'],
    // Origin absoluto para gerar URLs corretas em HTTPS
    origin: process.env.HMR_HOST && process.env.HMR_HTTPS === 'true' ? `https://${process.env.HMR_HOST}` : undefined,
    // HMR configurável via env para funcionar atrás de HTTPS/NGINX no domínio
    // Use: HMR_HOST=www.avertum.com.br HMR_HTTPS=true
    hmr: process.env.HMR_HOST
      ? {
          protocol: process.env.HMR_HTTPS === 'true' ? 'wss' : 'ws',
          host: process.env.HMR_HOST,
          // Em HTTPS, o cliente usa 443 por padrão; informe explicitamente
          clientPort: process.env.HMR_HTTPS === 'true' ? 443 : undefined,
        }
      : {
          protocol: 'ws',
          host: 'localhost',
          port: 5173,
        },
    cors: true,
  },
  optimizeDeps: {
    include: ['axios'],
  },
})
