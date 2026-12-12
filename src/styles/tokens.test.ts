import { describe, expect, it } from 'vitest'
import css from './tokens.css?raw'

/**
 * WCAG 2.x contrast of the colour pairs the app really uses, read from tokens.css, so changing a
 * token can't quietly make text or controls hard to see. Text needs 4.5:1 (AA, 1.4.3); control
 * borders and the focus ring need 3:1 against what is next to them (1.4.11).
 */
const tokens = Object.fromEntries([...css.matchAll(/--([a-z0-9-]+):\s*(#[0-9a-f]{6})\b/gi)].map((m) => [m[1], m[2]]))

function luminance(hex: string): number {
  const channel = (value: number) => {
    const c = value / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
}

function contrast(foreground: string, background: string): number {
  const [light, dark] = [luminance(tokens[foreground]), luminance(tokens[background])].sort((a, b) => b - a)
  return (light + 0.05) / (dark + 0.05)
}

const TEXT: Array<[string, string]> = [
  ['color-text', 'color-bg'],
  ['color-text', 'color-surface'],
  ['color-text-muted', 'color-bg'],
  ['color-text-muted', 'color-surface'],
  ['color-text-muted', 'color-surface-muted'],
  ['color-primary', 'color-surface'],
  ['color-primary', 'color-bg'],
  ['color-on-primary', 'color-primary'],
  ['color-on-danger', 'color-danger'],
  ['color-danger', 'color-surface'],
  ['tone-neutral-text', 'tone-neutral-bg'],
  ['tone-info-text', 'tone-info-bg'],
  ['tone-success-text', 'tone-success-bg'],
  ['tone-warning-text', 'tone-warning-bg'],
  ['tone-danger-text', 'tone-danger-bg'],
]

const NON_TEXT: Array<[string, string]> = [
  ['color-border-strong', 'color-surface'],
  ['color-border-strong', 'color-bg'],
  ['color-border-strong', 'color-surface-muted'],
  ['color-focus', 'color-surface'],
  ['color-focus', 'color-bg'],
]

describe('Design token contrast (WCAG AA)', () => {
  it('reads every token it checks', () => {
    for (const name of [...TEXT, ...NON_TEXT].flat()) expect(tokens[name], name).toMatch(/^#[0-9a-f]{6}$/i)
  })

  it.each(TEXT)('text --%s on --%s is at least 4.5:1', (foreground, background) => {
    expect(contrast(foreground, background)).toBeGreaterThanOrEqual(4.5)
  })

  it.each(NON_TEXT)('control edge --%s on --%s is at least 3:1', (foreground, background) => {
    expect(contrast(foreground, background)).toBeGreaterThanOrEqual(3)
  })
})
