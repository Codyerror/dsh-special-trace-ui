/**
 * The markdown renderer's settled grammar: GFM plus the CJK-friendly strong
 * emphasis extension. Trimmed from the host primitives' two-arm pipeline —
 * this plugin renders settled trajectory content only (streaming cells
 * re-parse per snapshot, which the trajectory's moderate update rate
 * tolerates), so the settled arm uses the streaming grammar and TeX math
 * stays literal, a documented degradation versus the host's KaTeX arm.
 */
import type { Root } from 'mdast'
import { fromMarkdown } from 'mdast-util-from-markdown'
import { gfmFromMarkdown } from 'mdast-util-gfm'
import { gfm } from 'micromark-extension-gfm'
import { cjkFriendlyStrong } from '../dsh/md/cjkFriendlyStrong.ts'

/** GFM strikethrough requires `~~`; a single `~` stays literal, as in ranges such as `10~20`. */
const gfmOptions = { singleTilde: false }

/**
 * Parse GFM markdown into an mdast root.
 * @param text - Markdown source.
 * @returns The mdast root.
 */
export function parseGfm(text: string): Root {
  return fromMarkdown(text, {
    extensions: [gfm(gfmOptions), cjkFriendlyStrong()],
    mdastExtensions: [gfmFromMarkdown()],
  })
}
