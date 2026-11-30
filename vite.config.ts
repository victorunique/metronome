import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    // Cloudflare's shared build CPUs must not run eight DOM/audio workers at once.
    maxWorkers: 2,
    testTimeout: 15_000,
    setupFiles: ['tests/setup.ts'],
    include: ['tests/{unit,integration}/**/*.test.{ts,tsx}'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json-summary', 'html'],
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/main.tsx'],
      thresholds: { statements: 80, branches: 70, functions: 80, lines: 80 },
    },
  },
});
