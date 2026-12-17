/**
 * Settled-markdown renderer for the trajectory chat plugin: parses the full
 * source per render and renders semantic React elements. Trajectory cells
 * are settled (streaming partials re-render at the snapshot's publication
 * cadence), so the settled arm alone suffices; the streaming/incremental
 * arms of the host renderer are intentionally omitted.
 */
import { memo, useMemo } from 'react'
import type { ReactNode } from 'react'
import clsx from 'clsx'
import { parseGfm } from './parse.ts'
import {
  collectReferenceTargets, createReferenceTargets, renderBlocks, renderFootnoteSection,
  wrapBlockChildren,
} from './render.tsx'
import type { MarkdownLabels, MarkdownRenderContext } from './render.tsx'

/** One settled full render: parse, resolve references, append the footnote section. */
function renderSettled(
  text: string,
  labels: MarkdownLabels,
  omitHtml: boolean,
): ReactNode[] {
  const root = parseGfm(text)
  const targets = createReferenceTargets()
  collectReferenceTargets(root.children, targets)
  const context: MarkdownRenderContext = {
    labels,
    omitHtml,
    targets,
    footnoteOrder: [],
    footnoteCounts: new Map(),
  }
  const blocks = wrapBlockChildren(
    renderBlocks(root.children.map((node, index) => ({
      node,
      key: node.position?.start.offset ?? -(index + 1),
    })), context),
    false,
  )
  const section = renderFootnoteSection(context)
  return section === null ? blocks : [...blocks, '\n', section]
}

/**
 * Render untrusted assistant-authored Markdown as semantic React elements.
 * @param props - `text` is the Markdown source; `labels` forwards localized
 * fence and footnote chrome (pass a reference-stable object); `variant`
 * selects compact secondary sizing versus full document typography;
 * `omitHtml` renders raw HTML as nothing instead of literal text.
 */
export const MarkdownText = memo(function MarkdownText({
  text, labels, variant = 'body', omitHtml = false,
}: {
  text: string
  labels: MarkdownLabels
  variant?: 'body' | 'compact'
  omitHtml?: boolean
}) {
  const children = useMemo(
    () => renderSettled(text, labels, omitHtml),
    [text, labels, omitHtml],
  )
  return (
    <div
      className={clsx('tcm-markdown', variant === 'compact' && 'tcm-compact')}
      data-markdown-variant={variant === 'compact' ? variant : undefined}
    >
      {children}
    </div>
  )
})
