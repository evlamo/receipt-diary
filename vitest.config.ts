import { defineConfig } from 'vitest/config'

// Processes, not threads: the date tests change the time zone, and only a process can.
export default defineConfig({ test: { include: ['tests/unit/**/*.test.ts'], pool: 'forks', maxWorkers: 2 } })
