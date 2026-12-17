/**
 * Chat bubble grouping: fold the trajectory turn/group layout into a flat,
 * time-ordered bubble stream.
 *
 * Main timeline bubbles carry system / user / assistant message records.
 * Auxiliary records (context, tool, subtool, compacted) never open a bubble:
 * they attach, in original order, to the nearest preceding main bubble's
 * fold groups (`contexts` and `tools`). Auxiliary records that appear before
 * any main record fold into a synthetic "initialization" system bubble, so
 * an orphan tool result at the head of a session still has a visible home.
 */
import type { TrajectoryCellProps } from '../dsh/trajectory-record.ts'
import type { TrajectoryTurnModel } from '../dsh/layout.ts'
import { trajectoryRecordId } from '../dsh/trajectory-record.ts'
import type { ChatStatus } from './format.ts'

/** Cell kinds that open a main timeline bubble. */
const MAIN_KINDS = new Set(['system', 'user', 'message'])

/** Cell kinds folded into the preceding bubble's `contexts` group. */
const CONTEXT_KINDS = new Set(['context'])

/** Fold role for a bubble: drives alignment and chrome. */
export type ChatRole = 'system' | 'user' | 'assistant' | 'init'

/** One main bubble with its folded auxiliary records. */
export interface ChatBubbleModel {
  /** Stable identity for React keys and fold-state retention. */
  readonly id: string
  readonly role: ChatRole
  /** Owning turn number (`null` for a standalone compaction section). */
  readonly turn: number | null
  readonly cell: TrajectoryCellProps
  /** Context records attached below this bubble (original order). */
  readonly contexts: readonly TrajectoryCellProps[]
  /** Tool / subtool / compaction records attached below this bubble. */
  readonly tools: readonly TrajectoryCellProps[]
}

interface MutableBubble {
  id: string
  role: ChatRole
  turn: number | null
  cell: TrajectoryCellProps
  contexts: TrajectoryCellProps[]
  tools: TrajectoryCellProps[]
}

/** Map a trajectory cell kind to a bubble role. */
function roleOf(cell: TrajectoryCellProps): ChatRole {
  switch (cell.kind) {
    case 'system': return 'system'
    case 'user': return 'user'
    case 'message': return 'assistant'
    default: return 'assistant'
  }
}

/**
 * Fold the grouped trajectory layout into an ordered bubble stream.
 * @param turns - Grouped display model from `deriveTrajectoryLayout` +
 *   `appendTrajectoryPartialLayout` (turn → groups → cells, in order).
 * @returns Bubble models in first-appearance order.
 */
export function foldBubbles(turns: readonly TrajectoryTurnModel[]): ChatBubbleModel[] {
  const bubbles: MutableBubble[] = []
  let current: MutableBubble | null = null

  const openBubble = (cell: TrajectoryCellProps, role: ChatRole, turn: number | null): MutableBubble => {
    const bubble: MutableBubble = {
      id: `${role}:${trajectoryRecordId(cell)}`,
      role,
      turn,
      cell,
      contexts: [],
      tools: [],
    }
    bubbles.push(bubble)
    return bubble
  }

  for (const turn of turns) {
    for (const group of turn.groups) {
      for (const cell of group.cells) {
        if (MAIN_KINDS.has(cell.kind)) {
          current = openBubble(cell, roleOf(cell), turn.turn)
          continue
        }
        // Auxiliary record: fold into the current bubble, or an init bubble.
        if (current === null) {
          const head = cell
          current = openBubble({
            index: 0,
            recordId: 'trajectory-chat/init',
            kind: 'system',
            text: '',
            timeSeconds: 0,
            startedAt: typeof head.startedAt === 'number' ? head.startedAt : null,
          }, 'init', turn.turn)
        }
        if (CONTEXT_KINDS.has(cell.kind)) {
          current.contexts.push(cell)
        } else {
          current.tools.push(cell)
        }
      }
    }
  }

  return bubbles
}

/** Derive a bubble's lifecycle status from its own cell facts and attachments. */
export function bubbleStatus(cell: TrajectoryCellProps, hasRunningAttachment: boolean): ChatStatus {
  if (cell.isError === true) return 'failed'
  if (cell.assistantMetrics !== undefined && cell.assistantMetrics.completedTime === null) return 'running'
  if (hasRunningAttachment) return 'running'
  if (bubbleStartMillis(cell) === null && bubbleFrozenMillis(cell) === null) return 'unknown'
  return 'success'
}

/** Whether an auxiliary tool record is still awaiting its result. */
export function auxiliaryCellRunning(cell: TrajectoryCellProps): boolean {
  if (cell.kind !== 'tool' && cell.kind !== 'subtool') return false
  return cell.isError !== true && cell.outputDetail === undefined && cell.timeSeconds === null
}

/**
 * Resolve the millisecond start instant for a bubble's elapsed badge:
 * assistant metrics first, then the cell's own `startedAt`; `null` when no
 * trustworthy stamp exists (the badge then shows the unknown arm).
 */
export function bubbleStartMillis(cell: TrajectoryCellProps): number | null {
  const metricsStart = cell.assistantMetrics?.stepStartTime
  if (typeof metricsStart === 'number' && Number.isFinite(metricsStart)) return metricsStart
  if (typeof cell.startedAt === 'number' && Number.isFinite(cell.startedAt)) return cell.startedAt
  return null
}

/**
 * Resolve a bubble's frozen elapsed milliseconds; `null` while running (the
 * badge then ticks from the start instant) or when no duration is known.
 */
export function bubbleFrozenMillis(cell: TrajectoryCellProps): number | null {
  const metrics = cell.assistantMetrics
  if (metrics !== undefined) {
    if (metrics.completedTime === null) return null
    if (typeof metrics.stepStartTime === 'number') {
      return Math.max(0, metrics.completedTime - metrics.stepStartTime)
    }
    // The layout folded the response time against the preceding wall clock;
    // keep that estimate when the step start itself was not recorded.
    if (cell.timeSeconds !== null && Number.isFinite(cell.timeSeconds)) {
      return Math.max(0, cell.timeSeconds * 1_000)
    }
    return null
  }
  if (cell.timeSeconds !== null && Number.isFinite(cell.timeSeconds)) {
    return cell.timeSeconds * 1_000
  }
  return null
}
