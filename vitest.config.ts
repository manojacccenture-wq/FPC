import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
    restoreMocks: true,
    coverage: {
      provider: 'v8',
      reportsDirectory: './coverage',
      include: [
        'src/app/**/*.{ts,tsx}',
        'src/features/**/*.{ts,tsx}',
        'src/roles/**/*.{ts,tsx}',
        'src/pages/**/*.{ts,tsx}',
        'src/shared/**/*.{ts,tsx}',
      ],
      exclude: [
        'src/**/*.{test,spec}.{ts,tsx}',
        'src/**/*.types.ts',
        'src/**/*.d.ts',
        'src/**/index.ts',
        'src/features/home-tour/demo/**',
        'src/features/home-tour/data/**',
        'src/test/**',
      ],
    },
  },
});
