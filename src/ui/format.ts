/**
 * Timing and status presentation for the trajectory chat bubbles.
 * `formatChatDuration` implements the task-required display format
 * (`12.3s`, `1m 02s`); the host's own `formatElapsedSeconds` arm stays
 * untouched for the ledger inspector.
 */

/** One bubble's lifecycle status, mapped from trajectory cell facts. */
export type ChatStatus = 'running' | 'success' | 'failed' | 'unknown'

/** Format an elapsed duration in milliseconds as `12.3s` / `1m 02s`. */
export function formatChatDuration(milliseconds: number): string {
  if (!Number.isFinite(milliseconds) || milliseconds < 0) return '—'
  const tenths = Math.round(milliseconds / 100)
  if (tenths < 600) return `${(tenths / 10).toFixed(1)}s`
  const totalSeconds = Math.floor(milliseconds / 1_000)
  const minutes = Math.floor(totalSeconds / 60)
  const rest = totalSeconds % 60
  if (minutes < 60) return `${minutes}m ${String(rest).padStart(2, '0')}s`
  const hours = Math.floor(minutes / 60)
  return `${hours}h ${String(minutes % 60).padStart(2, '0')}m`
}

/** Format a wall-clock timestamp as `HH:MM:SS`; `—` when unknown. */
export function formatClock(timestamp: number | null | undefined): string {
  if (typeof timestamp !== 'number' || !Number.isFinite(timestamp)) return '—'
  const date = new Date(timestamp)
  const two = (value: number) => String(value).padStart(2, '0')
  return `${two(date.getHours())}:${two(date.getMinutes())}:${two(date.getSeconds())}`
}

/** Status copy keys per status (resolved through the trajectory dictionary). */
export const STATUS_LABEL_KEY: Record<ChatStatus, string> = {
  running: 'status.running',
  success: 'status.success',
  failed: 'status.failed',
  unknown: 'status.unknown',
}
