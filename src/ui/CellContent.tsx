/**
 * Content renderers for trajectory cells inside chat bubbles and their fold
 * groups. Mirrors the host ledger's per-kind presentation — Markdown for
 * user/context/assistant records, payload/result blocks for tool records,
 * tool catalogs and prompt diffs for system records — over the plugin's
 * self-contained markdown and JSON primitives.
 */
import { useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import clsx from 'clsx'
import { structuredPatch } from 'diff'
import type { ConversationPromptSnapshot, MessageImageLoader } from '@deepseek-ai/dsh-client-ui-conversation/client'
import type { JsonValue } from '@deepseek-ai/dsh-util-values'
import type { TrajectoryCellProps, TrajectorySourceBlock } from '../dsh/trajectory-record.ts'
import { trajectoryPreviewText } from '../dsh/trajectory-preview.ts'
import type { TrajectoryTranslate } from '../dsh/locales.ts'
import { MarkdownText } from '../md/MarkdownText.tsx'
import type { MarkdownLabels } from '../md/render.tsx'
import { FenceCodeBlock, LineNumberedCode } from '../md/CodeBlock.tsx'
import { JsonTree } from './JsonTree.tsx'
import type { JsonTreeLabels } from './JsonTree.tsx'

/** Shared render chrome passed down from the view root. */
export interface ContentEnv {
  t: TrajectoryTranslate
  markdownLabels: MarkdownLabels
  jsonLabels: JsonTreeLabels
  renderSlot: (slot: 'conversation.trajectory.images', props: Record<string, unknown>) => ReactNode
  loadImage: MessageImageLoader
  stringWrapping: { getDefault(): boolean; setDefault(value: boolean): void }
}

function markdown(t: TrajectoryTranslate): MarkdownLabels {
  return {
    code: { copyLabel: t('copy'), copiedLabel: t('copied') },
    footnotes: t('markdown.footnotes'),
  }
}

function jsonLabels(t: TrajectoryTranslate): JsonTreeLabels {
  return {
    copyValue: t('copy.value'),
    copyJson: t('copy.json'),
    copyPath: t('copy.path'),
    copyPrettyJson: t('copy.prettyJson'),
    copyCompactJson: t('copy.compactJson'),
    copied: t('copied'),
    copyFailed: t('copy.failed'),
    collapseNode: t('collapse'),
    expandNode: t('expand'),
  }
}

/** Build the shared render chrome once per locale change. */
export function createContentEnv(t: TrajectoryTranslate, renderSlot: ContentEnv['renderSlot'], loadImage: MessageImageLoader, stringWrapping: ContentEnv['stringWrapping']): ContentEnv {
  return { t, markdownLabels: markdown(t), jsonLabels: jsonLabels(t), renderSlot, loadImage, stringWrapping }
}

/** Markdown source for a record, mirroring the ledger's `markdownSource`. */
function markdownSource(cell: TrajectoryCellProps): string | undefined {
  if (cell.kind === 'user' || cell.kind === 'context') return cell.inputDetail
  if (cell.kind === 'message' || cell.kind === 'compacted') return cell.outputDetail
  return undefined
}

function isMarkdownCell(cell: TrajectoryCellProps): boolean {
  return cell.kind === 'user' || cell.kind === 'context' || cell.kind === 'message'
}

/** Render one Markdown fragment (rendered or raw). */
export function MarkdownFragment({ text, rendered, variant, env }: {
  text: string
  rendered: boolean
  variant?: 'body' | 'compact'
  env: ContentEnv
}): ReactNode {
  if (rendered) {
    return (
      <div className="tcc-markdown">
        <MarkdownText text={text} labels={env.markdownLabels} variant={variant} />
      </div>
    )
  }
  return <pre className="tcc-raw">{text}</pre>
}

/** Parsed tool schema, when the recorded schema string parses. */
interface ParsedToolSchema {
  name: string
  description: string
  parameters: object
}

function parseToolSchema(value: string): ParsedToolSchema | undefined {
  try {
    const parsed: unknown = JSON.parse(value)
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return undefined
    const schema = parsed as Record<string, unknown>
    if (
      typeof schema.name !== 'string'
      || typeof schema.description !== 'string'
      || typeof schema.parameters !== 'object'
      || schema.parameters === null
      || Array.isArray(schema.parameters)
    ) return undefined
    return { name: schema.name, description: schema.description, parameters: schema.parameters }
  } catch {
    return undefined
  }
}

function parseJsonContainer(value: string): object | undefined {
  try {
    const parsed: unknown = JSON.parse(value)
    return typeof parsed === 'object' && parsed !== null ? parsed : undefined
  } catch {
    return undefined
  }
}

/** Attachment summary for one block list (names, never passed to the image loader). */
function attachmentEntries(blocks: readonly TrajectorySourceBlock[] | undefined): { block: TrajectorySourceBlock; name: string; meta: string }[] {
  if (blocks === undefined) return []
  const out: { block: TrajectorySourceBlock; name: string; meta: string }[] = []
  for (const block of blocks) {
    const ref = block.attachment ?? block.file
    if (ref === undefined) continue
    const name = ref.name ?? (block.attachment !== undefined ? 'image' : 'file')
    const bytes = typeof ref.bytes === 'number' ? `${(ref.bytes / 1024).toFixed(1)} KB` : ''
    const dims = block.attachment?.width !== undefined && block.attachment?.height !== undefined
      ? `${block.attachment.width} × ${block.attachment.height}`
      : ''
    out.push({ block, name, meta: [block.attachment?.mediaType ?? '', bytes, dims].filter(Boolean).join(' · ') })
  }
  return out
}

/** Render one cell's full content for a bubble body or fold item. */
export function CellContent({ cell, env, preview = false }: {
  cell: TrajectoryCellProps
  env: ContentEnv
  preview?: boolean
}): ReactNode {
  // Reasoning is readable by default; the disclosure can still collapse it.
  const [thinkingExpanded, setThinkingExpanded] = useState(true)

  // Assistant records: thinking disclosure + output + tool-call chips + attachments.
  if (cell.kind === 'message') {
    if (cell.sourceBlocks !== undefined && cell.sourceBlocks.length > 0
      && cell.sourceBlocks.every(block => block.type === 'tool-addition' || block.type === 'tool-removal')) {
      return <pre className="tcc-raw">{cell.inputDetail}</pre>
    }
    if (cell.thinkingDetail) {
      return (
        <div className="tcc-assistant">
          <div className="tcc-thinking">
            <button
              type="button"
              className="tcc-thinkingToggle"
              aria-expanded={thinkingExpanded}
              onClick={() => { setThinkingExpanded(current => !current) }}
            >
              {env.t('record.thinking')}
              <span className={clsx('tcc-chev', thinkingExpanded && 'tcc-chevOpen')} aria-hidden="true">▸</span>
            </button>
            {thinkingExpanded && (
              <MarkdownFragment text={cell.thinkingDetail} rendered variant="compact" env={env} />
            )}
          </div>
          {cell.outputDetail && (
            <MarkdownFragment text={cell.outputDetail} rendered env={env} />
          )}
          <ToolCallChips blocks={cell.sourceBlocks} env={env} />
          <CellAttachments blocks={cell.sourceBlocks} env={env} />
        </div>
      )
    }
    const source = markdownSource(cell)
    const hasToolCalls = cell.sourceBlocks?.some(block => block.type === 'tool-call') === true
    if (source === undefined && !hasToolCalls && (cell.sourceBlocks === undefined || cell.sourceBlocks.length === 0)) {
      return <p className="tcc-empty">{cell.text || env.t('record.noContent')}</p>
    }
    return (
      <div>
        {source !== undefined && <MarkdownFragment text={source} rendered env={env} />}
        {hasToolCalls && <ToolCallChips blocks={cell.sourceBlocks} env={env} />}
        <CellAttachments blocks={cell.sourceBlocks} env={env} />
      </div>
    )
  }

  // Markdown records (user / context / compacted).
  if (isMarkdownCell(cell)) {
    const source = markdownSource(cell)
    if (source === undefined || source === '') {
      return <p className="tcc-empty">{cell.text || env.t('record.noContent')}</p>
    }
    return <MarkdownFragment text={source} rendered env={env} />
  }

  // System records: label + summary; full prompt state is disclosed by the
  // bubble's own system-prompt section.
  if (cell.kind === 'system') {
    return cell.text === '' ? null : <p className="tcc-systemText">{cell.text}</p>
  }

  // Compaction records: the summary Markdown produced by the compaction pass.
  if (cell.kind === 'compacted') {
    const source = cell.outputDetail ?? cell.inputDetail
    if (source === undefined || source === '') {
      return <p className="tcc-empty">{cell.text || env.t('record.noContent')}</p>
    }
    return <MarkdownFragment text={source} rendered env={env} />
  }

  // Tool / subtool records: call summary + args + result.
  return <ToolCallContent cell={cell} env={env} preview={preview} />
}

/** Tool-call chips rendered under an assistant message, collapsed by default. */
function ToolCallChips({ blocks, env }: { blocks: readonly TrajectorySourceBlock[] | undefined; env: ContentEnv }): ReactNode {
  const calls = blocks?.filter(block => block.type === 'tool-call') ?? []
  if (calls.length === 0) return null
  return (
    <details className="tc-fold tc-toolCalls">
      <summary className="tc-foldSummary">
        <span className="tc-foldChev" aria-hidden="true">▸</span>
        <span aria-hidden="true">🔧</span>
        <span>{env.t('details.toolCalls')}</span>
        <span className="tc-foldCount">({calls.length})</span>
      </summary>
      <ul className="tcc-toolChips tc-toolChipsBody">
        {calls.map((call, index) => (
          <li key={call.callId ?? index}>
            <span className="tcc-toolChip">
              <span aria-hidden="true">🔧</span>
              <span className="tcc-toolChipName">{call.toolName ?? env.t('details.toolCall')}</span>
              {call.content !== '' && <span className="tcc-toolChipArgs">{trajectoryPreviewText(call.content)}</span>}
            </span>
          </li>
        ))}
      </ul>
    </details>
  )
}

/** Attachments rendered under a message. */
function CellAttachments({ blocks, env }: { blocks: readonly TrajectorySourceBlock[] | undefined; env: ContentEnv }): ReactNode {
  const entries = attachmentEntries(blocks)
  if (entries.length === 0) return null
  return (
    <ul className="tcc-attachments" aria-label={env.t('attachment.list')}>
      {entries.map(({ block, name, meta }, index) => (
        <li className="tcc-attachmentRow" key={index}>
          {block.attachment !== undefined
            ? env.renderSlot('conversation.trajectory.images', {
              images: [{ attachment: block.attachment, label: name }],
              align: 'start',
              thumbnail: true,
              loadImage: env.loadImage,
            })
            : <span className="tcc-attachmentIcon" aria-hidden="true">📎</span>}
          <span className="tcc-attachmentName">{name}</span>
          {meta !== '' && <span className="tcc-attachmentMeta">{meta}</span>}
        </li>
      ))}
    </ul>
  )
}

/** One tool/subtool record's args + result presentation. */
function ToolCallContent({ cell, env, preview }: { cell: TrajectoryCellProps; env: ContentEnv; preview: boolean }): ReactNode {
  const args = cell.inputDetail
  const result = cell.outputDetail
  const error = cell.isError === true
  const program = useMemo(() => codeProgram(cell), [cell])
  const jsonResult = !error && result !== undefined ? parseJsonContainer(result) : undefined
  const singleTextResult = cell.outputBlocks?.length === 1 && cell.outputBlocks[0]?.type === 'text'
  return (
    <div className="tcc-toolCall">
      {program !== undefined
        ? (
          <section>
            <h4 className="tcc-sectionTitle">{env.t('code.source')}</h4>
            <LineNumberedCode
              code={program.source}
              lang={program.language}
              labels={env.markdownLabels.code}
            />
          </section>
        )
        : args !== undefined && args !== '' && (
          <JsonTree
            data={parseJsonContainer(args) ?? args}
            label={env.t('tab.payload')}
            labels={env.jsonLabels}
            stringWrapping={env.stringWrapping}
            collapsedStringLines={preview ? 3 : 12}
            className="tcc-payload"
          />
        )}
      {result !== undefined && (
        error
          ? <pre className={clsx('tcc-raw', 'tcc-errorPayload')}>{result}</pre>
          : singleTextResult && jsonResult !== undefined
            ? (
              <JsonTree
                data={jsonResult}
                label={env.t('record.resultJson')}
                labels={env.jsonLabels}
                stringWrapping={env.stringWrapping}
                collapsedStringLines={preview ? 3 : 12}
                className="tcc-payload"
              />
            )
            : (cell.outputBlocks?.some(block => block.attachment !== undefined || block.content !== '') === true
              ? (
                <ToolOutputBlocks
                  blocks={cell.outputBlocks}
                  error={false}
                  preview={preview}
                  env={env}
                />
              )
              : (
                <MarkdownFragment text={result} rendered variant="compact" env={env} />
              ))
      )}
      {result === undefined && (
        <p className="tcc-empty">{env.t('code.running')}</p>
      )}
    </div>
  )
}

/** Tool result blocks in source order (text and images). */
function ToolOutputBlocks({ blocks, error, preview, env }: {
  blocks: readonly TrajectorySourceBlock[]
  error: boolean
  preview: boolean
  env: ContentEnv
}): ReactNode {
  return (
    <div className={clsx('tcc-resultBlocks', error && 'tcc-errorPayload')}>
      {blocks.map((block, index) => (
        block.attachment !== undefined
          ? (
            <div className="tcc-messageImages" key={index}>
              {env.renderSlot('conversation.trajectory.images', {
                images: [{ attachment: block.attachment }],
                align: 'start',
                loadImage: env.loadImage,
              })}
            </div>
          )
          : block.content !== ''
            ? <pre key={index} className="tcc-resultText">{block.content}</pre>
            : null
      ))}
    </div>
  )
}

/** Program-tool detection: a fenced code block in the recorded schema detail. */
function codeProgram(cell: TrajectoryCellProps): { source: string; language?: string; arguments: unknown } | undefined {
  if (cell.schemaDetail === undefined) return undefined
  const schema = parseToolSchema(cell.schemaDetail)
  if (schema === undefined || schema.name !== 'run_code') return undefined
  const rawArgs = cell.inputDetail
  if (rawArgs === undefined) return undefined
  const parsed = parseJsonContainer(rawArgs)
  const source = parsed !== undefined && typeof (parsed as Record<string, unknown>).command === 'string'
    ? (parsed as Record<string, unknown>).command as string
    : rawArgs
  const language = parsed !== undefined && typeof (parsed as Record<string, unknown>).language === 'string'
    ? (parsed as Record<string, unknown>).language as string
    : undefined
  return { source, language, arguments: parsed }
}

/** Tool catalog for a system record's prompt snapshot. */
export function ToolCatalog({ tools, env }: { tools: ConversationPromptSnapshot['tools']; env: ContentEnv }): ReactNode {
  if (tools.length === 0) return <p className="tcc-empty">{env.t('record.toolsMissing')}</p>
  return (
    <div className="tcc-toolCatalog">
      {tools.map((tool, index) => (
        <details className="tcc-toolCatalogItem" key={`${tool.name}:${index}`}>
          <summary className="tcc-toolCatalogSummary">
            <span className="tcc-chev" aria-hidden="true">▸</span>
            <span aria-hidden="true">🔧</span>
            <span className="tcc-toolCatalogName">{tool.name}</span>
            <span className="tcc-toolCatalogDesc">{tool.description}</span>
          </summary>
          <div className="tcc-toolCatalogBody">
            <JsonTree
              data={tool.parameters}
              label={env.t('record.namedParametersJson', { name: tool.name })}
              labels={env.jsonLabels}
              stringWrapping={env.stringWrapping}
            />
          </div>
        </details>
      ))}
    </div>
  )
}

interface PromptDiffLine {
  kind: 'meta' | 'context' | 'added' | 'removed'
  text: string
}

function promptDiffLines(before: string, after: string): readonly PromptDiffLine[] {
  const patch = structuredPatch('', '', before, after, undefined, undefined, { context: 3 })
  return patch.hunks.flatMap((hunk, hunkIndex) => [
    ...(hunkIndex === 0 ? [] : [{ kind: 'meta' as const, text: '' }]),
    { kind: 'meta' as const, text: `@@ -${hunk.oldStart},${hunk.oldLines} +${hunk.newStart},${hunk.newLines} @@` },
    ...hunk.lines.flatMap((line): PromptDiffLine[] => {
      if (line.startsWith('\\')) return []
      if (line.startsWith('+')) return [{ kind: 'added', text: line }]
      if (line.startsWith('-')) return [{ kind: 'removed', text: line }]
      return [{ kind: 'context', text: line }]
    }),
  ])
}

/** System-prompt/tool diff between two prompt snapshots. */
export function SystemPromptDiff({ before, after, env }: {
  before: ConversationPromptSnapshot
  after: ConversationPromptSnapshot
  env: ContentEnv
}): ReactNode {
  const toolsBefore = JSON.stringify(before.tools, null, 2)
  const toolsAfter = JSON.stringify(after.tools, null, 2)
  return (
    <div className="tcc-diffSections">
      {before.system !== after.system && (
        <DiffSection title={env.t('record.systemPrompt')} before={before.system} after={after.system} />
      )}
      {toolsBefore !== toolsAfter && (
        <DiffSection title={env.t('record.tools')} before={toolsBefore} after={toolsAfter} />
      )}
    </div>
  )
}

function DiffSection({ title, before, after }: { title: string; before: string; after: string }): ReactNode {
  const lines = promptDiffLines(before, after)
  if (lines.length === 0) return null
  return (
    <section className="tcc-diffSection">
      <h3 className="tcc-sectionTitle">{title}</h3>
      <pre className="tcc-diff">
        {lines.map((line, index) => (
          <span className={`tcc-diff-${line.kind}`} key={index}>
            {line.text || ' '}
            {'\n'}
          </span>
        ))}
      </pre>
    </section>
  )
}

/** The system prompt's rendered text, for the inspector tab. */
export function SystemPromptText({ text, env }: { text: string; env: ContentEnv }): ReactNode {
  if (text === '') return <p className="tcc-empty">{env.t('record.systemPromptMissing')}</p>
  return (
    <div className="tcc-markdown">
      <MarkdownText text={text} labels={env.markdownLabels} />
    </div>
  )
}
