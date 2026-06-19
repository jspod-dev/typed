import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    name: 'defer',
    include: ['./__tests__/**/*.test.js'],
  },
});
