/**
 * Structural contracts the chat view consumes from the DSH runtime, plus the
 * client-plugin context shape used by the Client entry. Kept local so the
 * bundle stays self-contained and only depends on the public slot/service
 * surfaces the host guarantees.
 */
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import type { ImageAttachmentRef } from '@deepseek-ai/dsh-attachment'
import type { MessageImageLoader } from '@deepseek-ai/dsh-client-ui-conversation/client'
import type { SnapshotSelectorHook } from '@deepseek-ai/dsh-client-ui-slots'
import type { TrajectorySnapshot } from '../dsh/trajectory-contract.ts'
import type { TrajectoryTranslate } from '../dsh/locales.ts'

/** Session lifecycle facts the chat view reads through `useSession`. */
export interface ChatSessionSnapshot {
  openState?: string
  loadingOlder?: boolean
  hasMore?: boolean
}

/** One-shot focus request addressed to the selected conversation view. */
export interface ConversationViewRequestLocal {
  readonly view: string
  readonly focus: string
}

/** Owner props supplied to every `conversation.view` entry. */
export interface ConvViewOwnerPropsLocal {
  inspectCall: ((callId: string) => void) | undefined
  viewRequest: ConversationViewRequestLocal | null
  openView: (view: string, focus: string) => void
  completeViewRequest: () => void
}

/** Session-scoped controls injected by this plugin's view registration. */
export interface TrajectoryChatViewInjected {
  /** Load one older history page from the Session; false when unavailable. */
  loadOlder: () => Promise<boolean>
  /** Resolve an attachment to a displayable object URL. */
  loadImage: MessageImageLoader
  /** Shared JSON string-wrapping preference. */
  stringWrapping: { getDefault(): boolean; setDefault(value: boolean): void }
}

/** Complete props received by the chat view root. */
export type TrajectoryChatViewProps = ConvViewOwnerPropsLocal
  & TrajectoryChatViewInjected
  & {
    sessionId: SessionId
    useSession: SnapshotSelectorHook<ChatSessionSnapshot>
    useTrajectory: SnapshotSelectorHook<TrajectorySnapshot>
    t: TrajectoryTranslate
  }

/** Entry rendered inside the View More menu; only its effect is used. */
export interface HeaderViewsActionsOwnerPropsLocal {
  entries: readonly { readonly id: string; readonly label: string; readonly pinned: boolean; readonly active?: boolean }[]
  onOpen: (id: string) => void
  onPinnedChange: (id: string, pinned: boolean) => void
  onDismiss: () => void
}

/** One observable source the client slot service accepts under `hooks`. */
export interface HostObservable<T> {
  getSnapshot: () => T
  subscribe: (listener: () => void) => () => void
}

/** One raw slot registration as exposed by the slot inspection surface. */
export interface ClientSlotEntry {
  component?: unknown
  options: Record<string, unknown>
}

/** Minimal Slot service surface used by this plugin. */
export interface ClientSlots {
  inject(ownerSlot: string, factory: () => () => void): void
  register(options: Record<string, unknown>, component: unknown): () => void
  entries(slot: string): readonly ClientSlotEntry[]
  subscribe(slot: string, listener: () => void): () => void
}

/** Minimal locale service surface used by this plugin. */
export interface ClientLocale {
  register(ns: string, dicts: Record<string, Record<string, string>>): () => void
  bind(ns: string): TrajectoryTranslate
}

/** Trajectory target face read by the injected view controls. */
export interface TrajectoryTarget {
  getSnapshot(): TrajectorySnapshot
  subscribe(listener: () => void): () => void
}

/** Conversation service slice used by this plugin. */
export interface ClientUiConversation {
  binding(sessionId: SessionId): {
    target(name: 'trajectory'): TrajectoryTarget
    activate(viewId: string): void
  }
  imageUrl(sessionId: SessionId, attachment: ImageAttachmentRef): Promise<string>
  peekImageUrl(sessionId: SessionId, attachment: ImageAttachmentRef): string | undefined
}

/** Sessions service slice used by this plugin. */
export interface ClientSessions {
  binding(sessionId: SessionId): { session: { loadOlder(): Promise<void> } } | undefined
}

/** Client Cordis context slice used by this plugin. */
export interface ClientContext {
  slots: ClientSlots
  locale: ClientLocale
  uiConversation: ClientUiConversation
  sessions: ClientSessions
  effect(fn: () => (() => void) | void, label?: string): void
  logger?: { warn(...args: unknown[]): void }
}
