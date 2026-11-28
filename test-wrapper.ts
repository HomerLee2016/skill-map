// Finds every *.test.ts / *.test.tsx file and runs them with the Node test runner.
// Each file runs in its own process, two at a time (the 2 CPU cores of a GitHub Actions runner).
// It is executed via the npm "test" script.
import { readdirSync, statSync } from 'fs';
import { join } from 'path';
import { spawnSync } from 'child_process';

// Third-party packages ship their own *.test.* files; importing them breaks the run.
const IGNORED_DIRS = new Set(['node_modules', 'dist', 'dist-e2e', '.git', 'e2e-results', 'playwright-report']);

/** Recursively collect test files matching the given pattern */
function collectTestFiles(dir: string, pattern: RegExp, files: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    if (IGNORED_DIRS.has(entry)) continue;
    const fullPath = join(dir, entry);
    const stats = statSync(fullPath);
    if (stats.isDirectory()) {
      collectTestFiles(fullPath, pattern, files);
    } else if (pattern.test(entry)) {
      files.push(fullPath);
    }
  }
  return files;
}

// Pattern matches *.test.ts or *.test.tsx (the Playwright specs are *.spec.ts and run separately).
const testFiles = collectTestFiles(process.cwd(), /\.test\.(ts|tsx)$/i);

if (testFiles.length === 0) {
  console.warn('⚠️ No test files found.');
} else {
  const result = spawnSync(process.execPath, ['--import', 'tsx', '--test', '--test-concurrency=2', ...testFiles], { stdio: 'inherit' });
  process.exit(result.status ?? 1);
}
