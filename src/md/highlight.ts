/**
 * The plugin's ONE syntax highlighter: a synchronous fine-grained shiki core
 * (JavaScript regex engine — no oniguruma WASM, bundle-friendly) with a
 * curated grammar allowlist and a CSS-variables theme, mirroring the host
 * primitives' highlight.ts. Boot grammars cover the markdown-fence and
 * run_code surfaces (TypeScript/JS family, shell, JSON, plus python, yaml,
 * rust, go, markdown, diff); every other language renders plain monospace —
 * never an error. Colors resolve through `--shiki-*` custom properties the
 * host theme already ships.
 */
import { createHighlighterCoreSync, createCssVariablesTheme } from 'shiki/core'
import { createJavaScriptRegexEngine, defaultJavaScriptRegexConstructor } from 'shiki/engine/javascript'
import langTs from '@shikijs/langs/typescript'
import langBash from '@shikijs/langs/shellscript'
import langJson from '@shikijs/langs/json'
import langPython from '@shikijs/langs/python'
import langYaml from '@shikijs/langs/yaml'
import langRust from '@shikijs/langs/rust'
import langGo from '@shikijs/langs/go'
import langMarkdown from '@shikijs/langs/markdown'
import langDiff from '@shikijs/langs/diff'
import type { HighlighterCore } from 'shiki/core'
import type { CSSProperties } from 'react'

const LANGS = [
  langTs, langBash, langJson, langPython, langYaml, langRust, langGo, langMarkdown, langDiff,
]

const LANG_ALIASES = new Map<string, string>([
  ['typescript', 'typescript'], ['ts', 'typescript'], ['tsx', 'typescript'],
  ['javascript', 'typescript'], ['js', 'typescript'], ['jsx', 'typescript'],
  ['shellscript', 'shellscript'], ['bash', 'shellscript'], ['sh', 'shellscript'],
  ['shell', 'shellscript'], ['zsh', 'shellscript'],
  ['json', 'json'], ['jsonc', 'json'],
  ['py', 'python'], ['python', 'python'],
  ['yaml', 'yaml'], ['yml', 'yaml'],
  ['rs', 'rust'], ['rust', 'rust'],
  ['go', 'go'],
  ['md', 'markdown'], ['markdown', 'markdown'],
  ['diff', 'diff'], ['patch', 'diff'],
])

export function grammarForHint(lang: string | undefined): string | undefined {
  return lang === undefined ? undefined : LANG_ALIASES.get(lang.toLowerCase())
}

const cssVariablesTheme = createCssVariablesTheme({
  name: 'css-variables',
  variablePrefix: '--shiki-',
  fontStyle: true,
})

const regexEngine = createJavaScriptRegexEngine({
  forgiving: true,
  regexConstructor: pattern => defaultJavaScriptRegexConstructor(pattern, {
    lazyCompileLength: Number.POSITIVE_INFINITY,
  }),
})

const TOKENIZE_MAX_LINE_LENGTH = 1000

let singleton: HighlighterCore | undefined

function highlighter(): HighlighterCore {
  singleton ??= createHighlighterCoreSync({
    themes: [cssVariablesTheme],
    langs: LANGS,
    engine: regexEngine,
  })
  return singleton
}

/** One highlighted run of a line: the text and the inline style shiki assigned it. */
export interface HighlightSpan {
  text: string
  style: CSSProperties
}

const DECORATION_BITS: readonly (readonly [number, string])[] = [[4, 'underline'], [8, 'line-through']]

function spanStyle(token: { color?: string; fontStyle?: number }): CSSProperties {
  const style: CSSProperties = { color: token.color }
  const bits = token.fontStyle ?? 0
  if ((bits & 1) !== 0) style.fontStyle = 'italic'
  if ((bits & 2) !== 0) style.fontWeight = 'bold'
  const decorations = DECORATION_BITS.filter(([bit]) => (bits & bit) !== 0)
  if (decorations.length > 0) style.textDecoration = decorations.map(([, value]) => value).join(' ')
  return style
}

function lineSpans(line: readonly { content: string; color?: string; fontStyle?: number }[]): HighlightSpan[] {
  const spans: HighlightSpan[] = []
  let pendingWhitespace = ''
  for (const [index, token] of line.entries()) {
    if (/^\s+$/.test(token.content) && index + 1 < line.length) {
      pendingWhitespace += token.content
      continue
    }
    spans.push({ text: pendingWhitespace + token.content, style: spanStyle(token) })
    pendingWhitespace = ''
  }
  return spans
}

/**
 * Tokenize `code` into per-line highlighted runs when `lang` maps to a
 * registered grammar; `undefined` means the caller renders its plain
 * fallback. The trailing terminator line shiki appends is dropped so the run
 * count matches the caller's own line array.
 */
export function highlightLines(code: string, lang: string | undefined): HighlightSpan[][] | undefined {
  const resolved = grammarForHint(lang)
  if (resolved === undefined) return undefined
  const { tokens } = highlighter().codeToTokens(code, {
    lang: resolved,
    theme: 'css-variables',
    tokenizeMaxLineLength: TOKENIZE_MAX_LINE_LENGTH,
  })
  const last = tokens[tokens.length - 1]
  const lines = tokens.length > 1 && last !== undefined && last.length === 0
    ? tokens.slice(0, -1)
    : tokens
  return lines.map(line => lineSpans(line))
}
