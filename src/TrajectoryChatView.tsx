/**
 * Chat-bubble replacement for the trajectory view. It keeps the host's
 * history windowing, partial streaming, search, and cross-view inspect
 * semantics, but folds the turn/group/cell ledger into a virtualized bubble
 * stream with folded context/tool groups and live elapsed timers.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { TrajectoryCellProps } from './dsh/trajectory-record.ts'
import type { TrajectorySnapshot } from './dsh/trajectory-contract.ts'
import { deriveTrajectoryLayout } from './dsh/layout.ts'
import type { TrajectoryTranslate } from './dsh/locales.ts'
import { createContentEnv } from './ui/CellContent.tsx'
import type { ContentEnv } from './ui/CellContent.tsx'
import type { ChatBubbleModel } from './ui/bubbles.ts'
import { foldBubbles } from './ui/bubbles.ts'
import { ChatStream } from './ui/ChatStream.tsx'
import { TrajectoryImages } from './ui/TrajectoryImages.tsx'
import type { TrajectoryImageEntry } from './ui/TrajectoryImages.tsx'
import type { TrajectoryChatViewProps } from './ui/view-types.ts'

const HISTORY_PAGE_NODES = 50

/** Highest index whose node seq is at or before the fixed history tail. */
function lastIndexAtOrBefore(nodes: readonly { readonly seq: number }[], seq: number): number {
  let found = -1
  for (let index = 0; index < nodes.length; index++) {
    const node = nodes[index]
    if (node !== undefined && node.seq <= seq) found = index
  }
  return found
}

/** Lowercased searchable text for one record (bounded to displayed facts). */
function cellSearchText(cell: TrajectoryCellProps): string {
  const parts: (string | undefined)[] = [
    cell.text,
    cell.previewMarkdown,
    cell.inputDetail,
    cell.outputDetail,
    cell.thinkingDetail,
    cell.toolName,
    cell.schemaDetail,
    cell.systemPromptDetail,
    cell.resultPreviewMarkdown,
    cell.promptDetail?.system,
  ]
  for (const tool of cell.promptDetail?.tools ?? []) {
    parts.push(tool.name, tool.description)
  }
  for (const block of cell.sourceBlocks ?? []) parts.push(block.content, block.toolName)
  for (const block of cell.outputBlocks ?? []) parts.push(block.content)
  return parts.filter((part): part is string => part !== undefined && part !== '').join('\n').toLowerCase()
}

function bubbleHasCall(bubble: ChatBubbleModel, callId: string): boolean {
  const cells: readonly TrajectoryCellProps[] = [bubble.cell, ...bubble.contexts, ...bubble.tools]
  return cells.some(cell =>
    cell.callId === callId || cell.sourceBlocks?.some(block => block.callId === callId) === true)
}

/**
 * Trajectory view root.
 * @param props - Slot owner/injected props, session hooks, and locale translator.
 * @returns Toolbar plus the virtualized chat stream.
 */
export function TrajectoryChatView({
  useSession, useTrajectory, loadOlder, loadImage, stringWrapping,
  viewRequest, completeViewRequest, t,
}: TrajectoryChatViewProps): ReactNode {
  const completeInspection = useTrajectory(snapshot => snapshot)
  const latestNodeSeq = completeInspection.eventNodes.at(-1)?.seq
  const [historyTailSeq, setHistoryTailSeq] = useState<number | undefined>(latestNodeSeq)
  const [historyNodeLimit, setHistoryNodeLimit] = useState(HISTORY_PAGE_NODES)
  const fixedTailSeq = historyTailSeq ?? latestNodeSeq
  const historyTailIndex = fixedTailSeq === undefined
    ? -1
    : lastIndexAtOrBefore(completeInspection.eventNodes, fixedTailSeq)
  const historyEndIndex = historyTailIndex < 0 && latestNodeSeq !== undefined
    ? completeInspection.eventNodes.length
    : historyTailIndex + 1
  const historyStartIndex = Math.max(0, historyEndIndex - historyNodeLimit)
  useEffect(() => {
    if (latestNodeSeq !== undefined && (historyTailSeq === undefined || historyTailIndex < 0)) {
      setHistoryTailSeq(latestNodeSeq)
    }
  }, [historyTailIndex, historyTailSeq, latestNodeSeq])

  const inspection = useMemo<TrajectorySnapshot>(() => {
    if (historyStartIndex === 0) return completeInspection
    const eventNodes = completeInspection.eventNodes.slice(historyStartIndex)
    const firstSeq = eventNodes[0]?.seq ?? 0
    return {
      ...completeInspection,
      eventNodes,
      requests: completeInspection.requests.filter(request =>
        request.startSeq >= firstSeq || (request.resultSeq ?? -1) >= firstSeq),
    }
  }, [completeInspection, historyStartIndex])

  const historyLoading = useSession(snapshot => snapshot.openState === 'loading')
  const olderHistoryLoading = useSession(snapshot => snapshot.loadingOlder === true)
  const sessionHasOlderHistory = useSession(snapshot => snapshot.hasMore === true)
  const hasResidentOlderHistory = historyStartIndex > 0
  const hasOlderHistory = hasResidentOlderHistory || sessionHasOlderHistory

  const nodes = inspection.eventNodes
  const eventLocations = inspection.eventLocations
  const partial = inspection.partial
  const runningCalls = inspection.runningCalls
  const requests = inspection.requests
  const callSchemas = inspection.callSchemas

  // Fold the live partial in the same pass as the finalized records. The
  // host's split approach (anchor the partial with empty blocks, then append)
  // puts running tool calls ahead of the streaming assistant message, which
  // would attach them to the previous bubble and leave the running bubble
  // without its tools.
  const turns = useMemo(() => deriveTrajectoryLayout({
    nodes,
    eventLocations,
    partial,
    runningCalls,
    requests,
    systemPrompts: inspection.systemPrompts,
    callSchemas,
  }, t), [
    nodes, eventLocations, partial, runningCalls, requests,
    inspection.systemPrompts, callSchemas, t,
  ])
  const bubbles = useMemo(() => foldBubbles(turns), [turns])

  const [searchQuery, setSearchQuery] = useState('')
  const matches = useMemo<ReadonlySet<string> | null>(() => {
    const query = searchQuery.trim().toLowerCase()
    if (query === '') return null
    const matched = new Set<string>()
    for (const bubble of bubbles) {
      const cells: readonly TrajectoryCellProps[] = [bubble.cell, ...bubble.contexts, ...bubble.tools]
      if (cells.some(cell => cellSearchText(cell).includes(query))) matched.add(bubble.id)
    }
    return matched
  }, [bubbles, searchQuery])

  // Fold state is component-local: it lives for the session tab's lifetime and
  // is never persisted. Keys are `${bubbleId}:${groupKind}`.
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(() => new Set())
  const toggleFold = useCallback((key: string) => {
    setExpanded((current) => {
      const next = new Set(current)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }, [])

  const loadEarlierHistory = useCallback(async () => {
    if (!hasResidentOlderHistory && !await loadOlder()) return false
    setHistoryNodeLimit(limit => limit + HISTORY_PAGE_NODES)
    return true
  }, [hasResidentOlderHistory, loadOlder])

  const focusCallId = viewRequest?.view === 'trajectory' ? viewRequest.focus : null
  const focusBubble = useMemo(() => {
    if (focusCallId === null) return null
    return bubbles.find(bubble => bubbleHasCall(bubble, focusCallId)) ?? null
  }, [bubbles, focusCallId])
  const focusFetching = useRef(false)

  // Reveal a focused tool call: load enough pages, then expand its fold group.
  useEffect(() => {
    if (focusCallId === null) return
    if (focusBubble !== null) {
      const key = `${focusBubble.id}:tools`
      setExpanded((current) => {
        if (current.has(key)) return current
        const next = new Set(current)
        next.add(key)
        return next
      })
      return
    }
    if (olderHistoryLoading || focusFetching.current) return
    if (hasResidentOlderHistory) {
      // Widen the resident window; historyStartIndex re-runs this effect.
      void loadEarlierHistory()
      return
    }
    if (sessionHasOlderHistory) {
      // Fetch another Session page; loadingOlder and this guard prevent a
      // duplicate fetch if live records re-render the view meanwhile.
      focusFetching.current = true
      void loadEarlierHistory().finally(() => { focusFetching.current = false })
      return
    }
    // No record owns the call id; acknowledge so the request does not stick.
    completeViewRequest()
  }, [
    completeViewRequest, focusBubble, focusCallId, hasResidentOlderHistory,
    historyStartIndex, olderHistoryLoading, loadEarlierHistory, sessionHasOlderHistory,
  ])

  const handleFocusApplied = useCallback(() => {
    completeViewRequest()
  }, [completeViewRequest])

  const env = useMemo<ContentEnv>(() => {
    const renderSlot: ContentEnv['renderSlot'] = (slot, props) => {
      if (slot !== 'conversation.trajectory.images') return null
      const images = Array.isArray(props.images) ? props.images as TrajectoryImageEntry[] : []
      return (
        <TrajectoryImages
          images={images}
          align={props.align === 'center' ? 'center' : 'start'}
          thumbnail={props.thumbnail === true}
          loadImage={loadImage}
        />
      )
    }
    return createContentEnv(t, renderSlot, loadImage, stringWrapping)
  }, [t, loadImage, stringWrapping])

  const empty = nodes.length === 0
    && partial === null
    && runningCalls.length === 0
    && (inspection.systemPrompts?.length ?? 0) === 0
    && bubbles.length === 0

  return (
    <div className="tc-root" data-trajectory-chat="" data-conversation-composer-overlay="">
      <div className="tc-toolbar" role="toolbar" aria-label={t('toolbar.aria')}>
        <label className="tc-search">
          <span className="tc-searchIcon" aria-hidden="true">⌕</span>
          <input
            type="search"
            className="tc-searchInput"
            placeholder={t('toolbar.searchPlaceholder')}
            aria-label={t('toolbar.search')}
            value={searchQuery}
            onChange={(event) => { setSearchQuery(event.currentTarget.value) }}
          />
          {matches !== null && <span className="tc-searchCount" aria-live="polite">{matches.size}</span>}
        </label>
        <span className="tc-legend" aria-hidden="true">
          <span className="tc-legendItem"><span className="tc-dot" data-status="running" />{t('status.running')}</span>
          <span className="tc-legendItem"><span className="tc-dot" data-status="success" />{t('status.success')}</span>
          <span className="tc-legendItem"><span className="tc-dot" data-status="failed" />{t('status.failed')}</span>
          <span className="tc-legendItem"><span className="tc-dot" data-status="unknown" />{t('status.unknown')}</span>
        </span>
        <span className="tc-recordCount">{t('chat.recordCount', { count: bubbles.length })}</span>
      </div>
      <ChatStream
        bubbles={bubbles}
        env={env}
        t={t}
        matches={matches}
        expanded={expanded}
        onToggleFold={toggleFold}
        hasOlderHistory={hasOlderHistory}
        olderHistoryLoading={olderHistoryLoading}
        loading={historyLoading}
        empty={empty}
        onLoadOlder={() => { void loadEarlierHistory() }}
        focusBubbleId={focusBubble?.id ?? null}
        onFocusApplied={handleFocusApplied}
      />
    </div>
  )
}
