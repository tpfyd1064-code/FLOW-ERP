import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { erpMiddleware } from './server/erpProxy.js';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [
      react(),
      {
        name: 'flow-erp-local-api',
        configureServer(server) {
          server.middlewares.use('/api/erp', erpMiddleware(env));
        }
      }
    ],
    server: {
      host: '127.0.0.1',
      cors: false,
      fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/server/**'] }
    }
  };
});
