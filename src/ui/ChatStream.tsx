/**
 * Virtualized chat stream: turn dividers + chat bubbles in one measured list.
 * Follow-tail tracking uses the 2px near-bottom rule; new snapshots keep the
 * tail pinned while the reader is at the bottom and never yank a reader who
 * scrolled up. Initial mount scrolls to the latest record.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { useVirtualizer } from '@tanstack/react-virtual'
import type { TrajectoryTranslate } from '../dsh/locales.ts'
import type { ChatBubbleModel } from './bubbles.ts'
import type { ContentEnv } from './CellContent.tsx'
import { ChatBubble } from './ChatBubble.tsx'

type StreamItem =
  | { kind: 'divider'; key: string; label: string }
  | { kind: 'bubble'; key: string; bubble: ChatBubbleModel }

/** Props for the virtualized message stream. */
export interface ChatStreamProps {
  bubbles: readonly ChatBubbleModel[]
  env: ContentEnv
  t: TrajectoryTranslate
  /** Bubble identities matching the active search, or null when idle. */
  matches: ReadonlySet<string> | null
  expanded: ReadonlySet<string>
  onToggleFold: (key: string) => void
  hasOlderHistory: boolean
  olderHistoryLoading: boolean
  loading: boolean
  empty: boolean
  onLoadOlder: () => void
  /** Bubble to center on for a cross-view inspect request. */
  focusBubbleId: string | null
  onFocusApplied: () => void
}

const NEAR_TAIL_PX = 2

function buildItems(bubbles: readonly ChatBubbleModel[], t: TrajectoryTranslate): StreamItem[] {
  const items: StreamItem[] = []
  let previousTurn: number | null | undefined
  for (const bubble of bubbles) {
    if (previousTurn === undefined || previousTurn !== bubble.turn) {
      const label = bubble.turn === null
        ? t('section.betweenTurns')
        : t('turn.label', { turn: bubble.turn })
      items.push({ kind: 'divider', key: `divider:${String(previousTurn)}:${String(bubble.turn)}:${bubble.id}`, label })
    }
    previousTurn = bubble.turn
    items.push({ kind: 'bubble', key: bubble.id, bubble })
  }
  return items
}

/**
 * Render the bubble stream with virtualization and follow-tail behavior.
 * @param props - Bubble models, render environment, search/fold state, and paging hooks.
 * @returns The stream plus jump-to-latest control.
 */
export function ChatStream({
  bubbles, env, t, matches, expanded, onToggleFold, hasOlderHistory, olderHistoryLoading,
  loading, empty, onLoadOlder, focusBubbleId, onFocusApplied,
}: ChatStreamProps): ReactNode {
  const scrollRef = useRef<HTMLDivElement>(null)
  const followsTailRef = useRef(true)
  const [followsTail, setFollowsTail] = useState(true)
  const items = useMemo(() => buildItems(bubbles, t), [bubbles, t])

  const virtualizer = useVirtualizer({
    count: items.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: index => (items[index]?.kind === 'divider' ? 36 : 140),
    overscan: 12,
    getItemKey: index => items[index]?.key ?? index,
  })
  const totalSize = virtualizer.getTotalSize()

  const stickToTail = useCallback(() => {
    const element = scrollRef.current
    if (element === null) return
    const lastIndex = items.length - 1
    if (lastIndex >= 0) virtualizer.scrollToIndex(lastIndex, { align: 'end' })
    element.scrollTop = element.scrollHeight
  }, [items.length, virtualizer])

  const handleScroll = useCallback(() => {
    const element = scrollRef.current
    if (element === null) return
    const nearTail = element.scrollHeight - element.clientHeight - element.scrollTop <= NEAR_TAIL_PX
    if (nearTail === followsTailRef.current) return
    followsTailRef.current = nearTail
    setFollowsTail(nearTail)
  }, [])

  // Panel open: start at the latest record.
  useEffect(() => {
    followsTailRef.current = true
    setFollowsTail(true)
    const first = requestAnimationFrame(() => { stickToTail() })
    const second = requestAnimationFrame(() => { requestAnimationFrame(() => { stickToTail() }) })
    return () => {
      cancelAnimationFrame(first)
      cancelAnimationFrame(second)
    }
    // Only on mount: later content changes use the follow effect below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Keep the tail pinned while the reader is following and content changes.
  useEffect(() => {
    if (!followsTailRef.current) return
    const frame = requestAnimationFrame(() => { stickToTail() })
    return () => { cancelAnimationFrame(frame) }
  }, [bubbles, totalSize, stickToTail])

  // Cross-view inspect: center the target bubble, then acknowledge the request.
  useEffect(() => {
    if (focusBubbleId === null) return
    const index = items.findIndex(item => item.kind === 'bubble' && item.bubble.id === focusBubbleId)
    if (index < 0) return
    let second = 0
    const first = requestAnimationFrame(() => {
      virtualizer.scrollToIndex(index, { align: 'center' })
      second = requestAnimationFrame(() => { onFocusApplied() })
    })
    return () => {
      cancelAnimationFrame(first)
      cancelAnimationFrame(second)
    }
  }, [focusBubbleId, items, onFocusApplied, virtualizer])

  const jumpToLatest = useCallback(() => {
    followsTailRef.current = true
    setFollowsTail(true)
    stickToTail()
  }, [stickToTail])

  if (loading && bubbles.length === 0) {
    return <div className="tc-state" role="status">{t('chat.loading')}</div>
  }
  if (empty && bubbles.length === 0) {
    return <div className="tc-state" role="status">{t('chat.empty')}</div>
  }

  return (
    <div className="tc-streamWrap">
      {hasOlderHistory && (
        <div className="tc-historyBar">
          <button
            type="button"
            className="tc-historyButton"
            disabled={olderHistoryLoading}
            onClick={onLoadOlder}
          >
            {olderHistoryLoading ? t('chat.loadingOlder') : t('chat.loadOlder')}
          </button>
        </div>
      )}
      <div className="tc-stream" ref={scrollRef} onScroll={handleScroll} tabIndex={0} aria-label={t('chat.aria')}>
        <div className="tc-streamInner" style={{ height: `${totalSize}px` }}>
          {virtualizer.getVirtualItems().map((virtualItem) => {
            const item = items[virtualItem.index]
            if (item === undefined) return null
            return (
              <div
                key={virtualItem.key}
                data-index={virtualItem.index}
                ref={virtualizer.measureElement}
                className="tc-virtualItem"
                style={{ transform: `translateY(${virtualItem.start}px)` }}
              >
                {item.kind === 'divider'
                  ? <div className="tc-divider" role="separator" aria-label={item.label}>{item.label}</div>
                  : (
                    <ChatBubble
                      bubble={item.bubble}
                      env={env}
                      t={t}
                      expanded={expanded}
                      onToggleFold={onToggleFold}
                      dim={matches !== null && !matches.has(item.bubble.id)}
                    />
                  )}
              </div>
            )
          })}
        </div>
      </div>
      {!followsTail && (
        <button type="button" className="tc-jumpLatest" onClick={jumpToLatest}>
          {t('chat.jumpLatest')} ↓
        </button>
      )}
    </div>
  )
}
