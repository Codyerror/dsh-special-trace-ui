/**
 * Native `<details>` fold groups at the bottom of a chat bubble. Context and
 * tool records stay collapsed by default; their open state is owned by the
 * view root so it survives virtualization unmounts for the lifetime of the
 * active session tab.
 */
import type { ReactNode } from 'react'
import clsx from 'clsx'
import type { TrajectoryCellProps } from '../dsh/trajectory-record.ts'
import type { TrajectoryTranslate } from '../dsh/locales.ts'
import { CellContent } from './CellContent.tsx'
import type { ContentEnv } from './CellContent.tsx'
import { auxiliaryCellRunning } from './bubbles.ts'
import { formatChatDuration } from './format.ts'

/** Fold group family rendered under one bubble. */
export type FoldKind = 'contexts' | 'tools'

const KIND_LABEL_KEY: Record<FoldKind, string> = {
  contexts: 'fold.contexts',
  tools: 'fold.tools',
}

function cellKindLabel(cell: TrajectoryCellProps, t: TrajectoryTranslate): string {
  switch (cell.kind) {
    case 'context': return t('kind.context')
    case 'tool': return t('kind.tool')
    case 'subtool': return t('kind.subtool')
    case 'compacted': return t('kind.compacted')
    default: return t('kind.sub')
  }
}

function cellName(cell: TrajectoryCellProps, t: TrajectoryTranslate): string {
  if (cell.kind === 'tool' || cell.kind === 'subtool') {
    return cell.toolName ?? (cell.text || t('kind.tool'))
  }
  return cell.text || cellKindLabel(cell, t)
}

/** Status + duration summary for one auxiliary record. */
function AuxStatus({ cell, t }: { cell: TrajectoryCellProps; t: TrajectoryTranslate }): ReactNode {
  const running = auxiliaryCellRunning(cell)
  const failed = cell.isError === true
  const status = running ? 'running' : failed ? 'failed' : 'success'
  const label = running ? t('status.running') : failed ? t('status.failed') : t('status.success')
  const duration = cell.timeSeconds !== null && Number.isFinite(cell.timeSeconds)
    ? formatChatDuration(Math.max(0, cell.timeSeconds * 1_000))
    : null
  return (
    <span className="tc-auxStatus" data-status={status}>
      {duration === null ? label : `${label} · ${duration}`}
    </span>
  )
}

/** One collapsed list of auxiliary records (`上下文 (n)` / `工具 (n)`). */
export function FoldGroup({ kind, cells, expanded, onToggle, env, t }: {
  kind: FoldKind
  cells: readonly TrajectoryCellProps[]
  expanded: boolean
  onToggle: () => void
  env: ContentEnv
  t: TrajectoryTranslate
}): ReactNode {
  if (cells.length === 0) return null
  return (
    <details
      className="tc-fold"
      open={expanded}
      onToggle={(event) => {
        // Ignore the synthetic toggle that mirrors a controlled prop change.
        if (event.currentTarget.open !== expanded) onToggle()
      }}
    >
      <summary className="tc-foldSummary">
        <span className={clsx('tc-foldChev', expanded && 'tc-foldChevOpen')} aria-hidden="true">▸</span>
        <span className="tc-foldTitle">{t(KIND_LABEL_KEY[kind])}</span>
        <span className="tc-foldCount">({cells.length})</span>
      </summary>
      {expanded && (
        <div className="tc-foldBody">
          {cells.map(cell => (
            <div className="tc-auxItem" key={`${cell.kind}:${cell.index}`}>
              <div className="tc-auxHead">
                <span className={clsx('tc-auxKind', `tc-auxKind--${cell.kind}`)}>
                  {cellKindLabel(cell, t)}
                </span>
                <span className="tc-auxName" title={cellName(cell, t)}>{cellName(cell, t)}</span>
                <AuxStatus cell={cell} t={t} />
              </div>
              <div className="tc-auxBody">
                <CellContent cell={cell} env={env} />
              </div>
            </div>
          ))}
        </div>
      )}
    </details>
  )
}
