import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    globals: true,
    environment: 'node',
    include: ['src/test/*.integration.test.ts'],
    globalSetup: ['./src/test/integration-setup.ts'],
    testTimeout: 15000,
    fileParallelism: false,
  },
})
