#!/usr/bin/env node
/**
 * Fails when any part of the mock API (src/mocks, MSW) is in a production build.
 *
 * The mock is meant for development only: it accepts made-up tokens and ships seed accounts with a
 * known password. main.tsx leaves it out of production builds, and this check makes CI prove that
 * on every build instead of trusting it.
 *
 * Usage: node scripts/check-no-mock.mjs [dist]   (exit 1 and a list of findings if anything is found)
 */
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { pathToFileURL } from 'node:url'

/** Files that only exist when MSW is set up. */
export const FORBIDDEN_FILES = ['mockServiceWorker.js']

/**
 * Text that only the mock or MSW contains. Each one is checked to still exist in the mock's
 * sources by check-no-mock.test.mjs, so renaming it there can't quietly disable this check.
 */
export const FORBIDDEN_TEXT = [
  'mockServiceWorker', // MSW's service worker script name
  'setupWorker', // MSW's browser API (src/mocks/browser.ts)
  'startMockApi', // our function that starts the mock (src/mocks/browser.ts)
  'mock-token.', // prefix of the tokens only the mock accepts (src/mocks/handlers.ts)
  'password123', // seed accounts' password (src/mocks/db.ts)
  'alice@example.com', // a seed account (src/mocks/db.ts)
]

function listFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? listFiles(path) : [path]
  })
}

/** Every forbidden file or text found under `dir`, as readable lines. */
export function findMockCode(dir) {
  const findings = []
  for (const file of listFiles(dir)) {
    const name = relative(dir, file).replaceAll('\\', '/')
    if (FORBIDDEN_FILES.some((forbidden) => name.endsWith(forbidden))) findings.push(`${name}: mock file`)
    if (!/\.(html|js|mjs|css|json|map|txt|webmanifest)$/.test(name)) continue
    const text = readFileSync(file, 'utf8')
    for (const marker of FORBIDDEN_TEXT) {
      if (text.includes(marker)) findings.push(`${name}: contains "${marker}"`)
    }
  }
  return findings
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const dir = process.argv[2] ?? 'dist'
  const findings = findMockCode(dir)
  if (findings.length > 0) {
    console.error(`The mock API is in the production build (${dir}):\n  ${findings.join('\n  ')}`)
    process.exit(1)
  }
  console.log(`No mock API code in ${dir} (${FORBIDDEN_FILES.length} files and ${FORBIDDEN_TEXT.length} markers checked).`)
}
