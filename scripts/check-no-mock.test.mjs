// @vitest-environment node
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { FORBIDDEN_FILES, FORBIDDEN_TEXT, findMockCode } from './check-no-mock.mjs'

const dirs = []
function fakeDist(files) {
  const dir = mkdtempSync(join(tmpdir(), 'dist-'))
  dirs.push(dir)
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(join(dir, name, '..'), { recursive: true })
    writeFileSync(join(dir, name), text)
  }
  return dir
}
afterEach(() => dirs.splice(0).forEach((dir) => rmSync(dir, { recursive: true, force: true })))

describe('check-no-mock', () => {
  it('passes a clean build', () => {
    const dir = fakeDist({ 'index.html': '<script src="/assets/index.js"></script>', 'assets/index.js': 'fetch("/api/projects")' })
    expect(findMockCode(dir)).toEqual([])
  })

  it('finds the service worker file and every marker', () => {
    const dir = fakeDist({
      'mockServiceWorker.js': '',
      'assets/index.js': FORBIDDEN_TEXT.join(' '),
    })
    const findings = findMockCode(dir)
    expect(findings).toContain('mockServiceWorker.js: mock file')
    for (const marker of FORBIDDEN_TEXT) expect(findings).toContain(`assets/index.js: contains "${marker}"`)
  })

  it('looks for markers that really are in the mock, so a rename there cannot disable it', () => {
    const mockSources = readdirSync('src/mocks')
      .filter((name) => name.endsWith('.ts') && !name.includes('.test.'))
      .map((name) => readFileSync(join('src/mocks', name), 'utf8'))
      .join('\n')
    const msw = readFileSync('node_modules/msw/lib/browser/index.js', 'utf8')
    for (const marker of FORBIDDEN_TEXT) expect(mockSources + msw, marker).toContain(marker)
    expect(FORBIDDEN_FILES).toEqual(['mockServiceWorker.js'])
  })
})
