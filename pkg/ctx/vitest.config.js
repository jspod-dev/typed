import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    name: 'ctx',
    include: ['./__tests__/**/*.test.js'],
  },
});
