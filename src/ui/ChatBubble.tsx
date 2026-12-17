/**
 * One chat bubble: role head, message body, optional fold groups, and the
 * lifecycle status + elapsed badge. A running bubble ticks every 500 ms and
 * freezes on completion; the timer cleans itself up when the bubble unmounts
 * (virtualized rows can unmount at any time).
 */
import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import clsx from 'clsx'
import type { TrajectoryCellProps } from '../dsh/trajectory-record.ts'
import type { TrajectoryTranslate, TrajectoryKey } from '../dsh/locales.ts'
import { CellContent, SystemPromptDiff, SystemPromptText, ToolCatalog } from './CellContent.tsx'
import type { ContentEnv } from './CellContent.tsx'
import type { ChatBubbleModel, ChatRole } from './bubbles.ts'
import { auxiliaryCellRunning, bubbleFrozenMillis, bubbleStartMillis, bubbleStatus } from './bubbles.ts'
import { formatChatDuration, formatClock } from './format.ts'
import type { ChatStatus } from './format.ts'
import { FoldGroup } from './FoldGroup.tsx'
import type { FoldKind } from './FoldGroup.tsx'

const ROLE_LABEL_KEY: Record<ChatRole, TrajectoryKey> = {
  system: 'role.system',
  user: 'role.user',
  assistant: 'role.assistant',
  init: 'role.init',
}

const STATUS_LABEL_KEY: Record<ChatStatus, TrajectoryKey> = {
  running: 'status.running',
  success: 'status.success',
  failed: 'status.failed',
  unknown: 'status.unknown',
}

/**
 * Elapsed badge text: frozen duration once complete, live elapsed while
 * running (500 ms cadence), and the last live value as a freeze fallback when
 * the completed record carries no duration of its own.
 */
function useBubbleDuration(cell: TrajectoryCellProps, status: ChatStatus): string {
  const frozen = bubbleFrozenMillis(cell)
  const knownStart = bubbleStartMillis(cell)
  const fallbackStart = useRef<number | null>(null)
  const lastElapsed = useRef<number | null>(null)
  const [now, setNow] = useState(() => Date.now())

  if (status === 'running' && knownStart === null && fallbackStart.current === null) {
    fallbackStart.current = Date.now()
  }
  const start = knownStart ?? (status === 'running' ? fallbackStart.current : null)
  const running = status === 'running'

  useEffect(() => {
    if (!running) return
    const tick = () => { setNow(Date.now()) }
    tick()
    const timer = setInterval(tick, 500)
    return () => { clearInterval(timer) }
  }, [running])

  let elapsed: number | null
  if (frozen !== null) {
    elapsed = frozen
  } else if (running && start !== null) {
    elapsed = Math.max(0, now - start)
    lastElapsed.current = elapsed
  } else {
    elapsed = lastElapsed.current
  }
  return elapsed === null ? '—' : formatChatDuration(elapsed)
}

/** System-prompt/tool-catalog details disclosed inside a system bubble. */
function SystemDetails({ cell, env }: { cell: TrajectoryCellProps; env: ContentEnv }): ReactNode {
  const { t } = env
  const [open, setOpen] = useState(false)
  const prompt = cell.promptDetail
  if (prompt === undefined && cell.systemPromptDetail === undefined) return null
  return (
    <details
      className="tc-promptDetails"
      open={open}
      onToggle={(event) => {
        if (event.currentTarget.open !== open) setOpen(current => !current)
      }}
    >
      <summary className="tc-promptSummary">
        <span className="tc-foldChev" aria-hidden="true">▸</span>
        <span>{t('record.systemPrompt')}</span>
        {prompt !== undefined && (
          <span className="tc-foldCount">({prompt.tools.length} {t('record.tools')})</span>
        )}
      </summary>
      {open && (
        <div className="tc-promptBody">
          {prompt === undefined
            ? <SystemPromptText text={cell.systemPromptDetail ?? ''} env={env} />
            : (
              <>
                {cell.previousPromptDetail !== undefined && (
                  <SystemPromptDiff before={cell.previousPromptDetail} after={prompt} env={env} />
                )}
                <SystemPromptText text={prompt.system} env={env} />
                <ToolCatalog tools={prompt.tools} env={env} />
              </>
            )}
        </div>
      )}
    </details>
  )
}

/** Props for one bubble row. */
export interface ChatBubbleProps {
  bubble: ChatBubbleModel
  env: ContentEnv
  t: TrajectoryTranslate
  expanded: ReadonlySet<string>
  onToggleFold: (key: string) => void
  /** Search dimming: true when a query is active and this bubble has no hit. */
  dim: boolean
}

/** Render one main bubble and its fold groups. */
export function ChatBubble({ bubble, env, t, expanded, onToggleFold, dim }: ChatBubbleProps): ReactNode {
  const cell = bubble.cell
  const hasRunningAttachment = bubble.tools.some(auxiliaryCellRunning)
    || bubble.contexts.some(auxiliaryCellRunning)
  const status = bubbleStatus(cell, hasRunningAttachment)
  const duration = useBubbleDuration(cell, status)
  const startedAt = typeof cell.startedAt === 'number' ? cell.startedAt : null
  const meta = [
    bubble.role === 'init' ? null : `#${cell.index}`,
    startedAt === null ? t('chat.unknownTime') : formatClock(startedAt),
  ].filter((part): part is string => part !== null).join(' · ')
  const fold = (kind: FoldKind, cells: readonly TrajectoryCellProps[]): ReactNode => {
    if (cells.length === 0) return null
    const key = `${bubble.id}:${kind}`
    return (
      <FoldGroup
        kind={kind}
        cells={cells}
        expanded={expanded.has(key)}
        onToggle={() => { onToggleFold(key) }}
        env={env}
        t={t}
      />
    )
  }
  return (
    <div
      className="tc-row"
      data-role={bubble.role}
      data-status={status}
      data-dim={dim || undefined}
      data-bubble-id={bubble.id}
    >
      <article className="tc-bubble">
        <header className="tc-head">
          <span className={clsx('tc-role', `tc-role--${bubble.role}`)}>
            {t(ROLE_LABEL_KEY[bubble.role])}
          </span>
          <span className="tc-headMeta">{meta}</span>
        </header>
        <div className="tc-body">
          {bubble.role === 'init'
            ? <p className="tc-initBody">{t('chat.initBody')}</p>
            : <CellContent cell={cell} env={env} />}
          {bubble.role !== 'init' && cell.kind === 'system' && <SystemDetails cell={cell} env={env} />}
        </div>
        {fold('contexts', bubble.contexts)}
        {fold('tools', bubble.tools)}
        <footer className="tc-foot">
          <span className="tc-status">
            <span className="tc-dot" aria-hidden="true" />
            <span className="tc-statusText">{t(STATUS_LABEL_KEY[status])}</span>
          </span>
          <span className="tc-sep" aria-hidden="true">·</span>
          <span className="tc-duration">{duration}</span>
        </footer>
      </article>
    </div>
  )
}
