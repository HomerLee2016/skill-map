import { existsSync, readdirSync } from 'node:fs'
import { execSync } from 'node:child_process'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { audioProxyPlugin } from './vite/plugins/audioProxy.ts'
import { cspHashesPlugin } from './vite/plugins/cspHashes.ts'

// Names of the repo's Supabase scripts, so the Admin tab can compare them with what the database reports.
const migrationsDir = new URL('./supabase/migrations/', import.meta.url)
const migrationFiles = existsSync(migrationsDir)
  ? readdirSync(migrationsDir).filter((name) => name.endsWith('.sql')).sort()
  : []

// Which commit this build was made from, so Admin can show what a device is running.
function buildCommit(): string {
  const fromEnv = process.env.WORKERS_CI_COMMIT_SHA || process.env.CF_PAGES_COMMIT_SHA || process.env.GITHUB_SHA
  if (fromEnv) return fromEnv.slice(0, 7)
  try {
    return execSync('git rev-parse --short=7 HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim()
  } catch {
    return 'unknown'
  }
}

// https://vite.dev/config/
export default defineConfig({
  base: './',
  define: {
    __MIGRATION_FILES__: JSON.stringify(migrationFiles),
    __BUILD_COMMIT__: JSON.stringify(buildCommit()),
    __BUILD_TIME__: JSON.stringify(new Date().toISOString()),
  },
  plugins: [
    react(),
    audioProxyPlugin(),
    viteSingleFile({
      useRecommendedBuildConfig: true,
    }),
    cspHashesPlugin(),
  ],
})
