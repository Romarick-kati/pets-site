import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Keep the client's requested NEXT_PUBLIC_* Supabase variable names usable
// in Vite without renaming them. Only publishable values belong here.
export default defineConfig({
  plugins: [react()],
  envDir: '..', // read the single .env in the project root
  envPrefix: ['VITE_', 'NEXT_PUBLIC_'],
  server: { port: 5173 },
  test: { environment: 'jsdom', setupFiles: './src/test-setup.js' },
});
