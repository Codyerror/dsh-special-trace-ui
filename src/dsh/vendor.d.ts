/**
 * Vendored structural type declarations for the DSH Client packages this
 * plugin interfaces with. The plugin bundles self-contained; these
 * declarations reproduce the public contract shapes the copied trajectory
 * modules and the slot registration consume. They are type-only: esbuild
 * erases every import that references them.
 */

declare module '@deepseek-ai/dsh-util-values' {
  export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue }
  /** Lazy reader over partial tool-call arguments (prefix/field reads). */
  export interface PartialArguments {
    raw(): string
    prefix(maxChars?: number): string
    length(): number | null
    isComplete(): boolean
    get<T = unknown>(field: string): T | undefined
  }
  export function assertNever(value: never): never
}

declare module '@deepseek-ai/dsh-attachment' {
  export interface ImageAttachmentRef {
    attachmentId: string
    name?: string
    mediaType?: string
    bytes?: number
    width?: number
    height?: number
  }
  export interface FileAttachmentRef {
    attachmentId: string
    name?: string
    mediaType?: string
    bytes?: number
  }
}

declare module '@deepseek-ai/dsh-session/types' {
  export type SessionId = string & { __brand: 'SessionId' }
  export interface SessionEvent<Type extends string = string> {
    seq: number
    time: number
    type: Type
    data: Record<string, unknown>
  }
}

declare module '@deepseek-ai/dsh-client-store' {
  export interface ObservableSnapshot<T> {
    getSnapshot: () => T
    subscribe: (listener: () => void) => () => void
  }
  export interface SnapshotStore<T> extends ObservableSnapshot<T> {
    set(value: T): void
  }
  export function createSnapshotStore<T>(initial: T): SnapshotStore<T>
  export type BoundActions<Store> = Store extends { actions: infer A } ? A : never
}

declare module '@deepseek-ai/dsh-client-ui-conversation/client' {
  import type { PartialArguments } from '@deepseek-ai/dsh-util-values'
  import type { ImageAttachmentRef } from '@deepseek-ai/dsh-attachment'

  export type MessageImageLoader = {
    (attachment: ImageAttachmentRef): Promise<string>
    peek?: (attachment: ImageAttachmentRef) => string | undefined
  }
  /** Model content block (shape-neutral pass-through for the layout fold). */
  export interface ContentBlock {
    type: string
    text?: string
    attachment?: unknown
    /** tool-addition / tool-removal blocks carry the affected tool name. */
    toolName?: string
    [key: string]: unknown
  }
  export interface ToolSchema {
    name: string
    description: string
    parameters: Record<string, unknown>
    [key: string]: unknown
  }
  export interface AssistantRequestConfig {
    provider: string
    model: string
    purpose?: string
    thinking?: string
    reasoningEffort?: string
    temperature?: number
    maxTokens?: number
    stop?: readonly string[]
  }
  export interface AssistantProviderMetadataView {
    provider: string
    model: string
  }
  export type AssistantBlock =
    | { kind: 'text'; text: string }
    | { kind: 'reasoning'; text: string }
    | { kind: 'image'; attachment: ImageAttachmentRef }
    | { kind: 'tool-call'; callId: string; name: string; argsRaw: string }
    | { kind: 'other'; block: unknown }
  export interface UserMessageNode {
    kind: 'user'
    messageId?: string
    seq: number
    time: number
    content: readonly ContentBlock[]
    source: unknown
  }
  export interface AssistantTiming {
    stepStartTime: number | null
    firstTokenTime: number | null
    completedTime: number
  }
  export interface AssistantMessageNode {
    kind: 'assistant'
    seq: number
    messageId?: string
    time: number
    turn: number
    step: number
    blocks: readonly AssistantBlock[]
    usage?: unknown
    providerMetadata?: AssistantProviderMetadataView
    requestConfig?: AssistantRequestConfig
    timing?: AssistantTiming
    interrupted?: true
  }
  export interface SteeringMessageNode {
    kind: 'steering'
    messageId: string
    seq: number
    time: number
    content: readonly ContentBlock[]
    source: unknown
  }
  export interface ContextProducerView {
    kind?: string
    name?: string
    [key: string]: unknown
  }
  export type KnownContextForm = string
  export interface ContextMessageNode {
    kind: 'context'
    seq: number
    time: number
    content: readonly ContentBlock[]
    source: unknown
    producer: ContextProducerView
    form: KnownContextForm | null
  }
  export type ModelRetryNode = {
    kind: 'model-retry'
    seq: number
    time: number
    retryState: 'scheduled' | 'started' | 'cancelled'
  } & Record<string, unknown>
  export interface TurnErrorNode {
    kind: 'turn-error'
    seq: number
    time: number
    turn: number
    step: number
    message: string
    code?: string
  }
  export interface TurnMaxTokensNode {
    kind: 'turn-max-tokens'
    seq: number
    time: number
    turn: number
    step: number
  }
  export interface ToolResultNode {
    kind: 'tool-result'
    seq: number
    time: number
    callId: string
    parentCallId?: string
    name: string
    args: PartialArguments
    call: { name: string; argsRaw: string } | null
    callTime: number | null
    content: readonly ContentBlock[]
    isError: boolean
    error?: { name: string; code: string; reason?: string }
    meta?: unknown
    subCalls: readonly ToolCallBlock[]
  }
  export interface CompactionSummaryNode {
    kind: 'compaction'
    seq: number
    time: number
    summary: string | null
    summaryEventSeq: number | null
    shadowedItemCount: number | null
    shadowedTokenCount: number | null
  }
  export interface UnknownSurfaceNode {
    kind: 'unknown'
    seq: number
    time: number
    type: string
    data: unknown
  }
  export interface CommandNode {
    kind: 'command'
    seq: number
    time: number
    commandId: string
    name: string | null
    args: string | null
    outcome: { kind: 'success' | 'error'; text?: string; sourceEventSeq?: number } | null
  }
  export type ConversationNode =
    | UserMessageNode
    | AssistantMessageNode
    | SteeringMessageNode
    | ContextMessageNode
    | ModelRetryNode
    | TurnErrorNode
    | TurnMaxTokensNode
    | ToolResultNode
    | CommandNode
    | CompactionSummaryNode
    | UnknownSurfaceNode
  interface ToolCallHead {
    callId: string
    parentCallId?: string
    name: string
    turn: number
    step: number
    time: number
    subCalls: readonly ToolCallBlock[]
    args: PartialArguments
  }
  export interface PreparingToolCall extends ToolCallHead {
    readonly phase: 'preparing'
  }
  export interface StartedToolCall extends ToolCallHead {
    readonly phase: 'start'
    readonly argsRaw: string
  }
  export type RunningToolCall = PreparingToolCall | StartedToolCall
  export type ToolCallBlock = RunningToolCall | ToolResultNode
  export interface PartialAssistant {
    turn: number
    step: number
    blocks: readonly AssistantBlock[]
  }
  export interface ConversationPromptSnapshot {
    config: AssistantRequestConfig
    system: string
    tools: readonly ToolSchema[]
  }
  export interface SystemPromptNode {
    seq: number
    time: number
    turn: number
    step: number
    text: string
    update: boolean
  }
  export interface RequestPromptChange {
    seq: number
    time: number
    kind: 'initial' | 'system' | 'tools' | 'system-and-tools'
    previous?: ConversationPromptSnapshot
  }
  interface RequestViewBase {
    startSeq: number
    startedAt: number
    completedAt: number | null
    status: 'running' | 'complete' | 'error'
    error?: string
    errorCode?: string
    providerMetadata?: AssistantProviderMetadataView
    requestConfig?: AssistantRequestConfig
    usage?: unknown
    resultSeq?: number
  }
  interface AssistantRequestView extends RequestViewBase {
    purpose: 'assistant'
    turn: number
    step: number
    prompt?: ConversationPromptSnapshot
    promptChange?: RequestPromptChange
    retry?: number
    maxRetries?: number
    retryDelayMs?: number
  }
  interface CompactionRequestView extends RequestViewBase {
    purpose: 'compaction'
    turn: number | null
    step: 0
    replacementSeq?: number
    summary?: readonly ContentBlock[]
    rawOutput?: readonly ContentBlock[]
  }
  export type RequestView = AssistantRequestView | CompactionRequestView
  export interface RequestInspectionSnapshot {
    requests: readonly RequestView[]
    callSchemas: ReadonlyMap<string, ToolSchema>
  }
  export interface StepLocation {
    readonly turn: number
    readonly step: number
    readonly start: unknown
    readonly end: unknown
    readonly status: 'open' | 'closed' | 'unknown'
  }
  export interface TurnLocation {
    readonly turn: number
    readonly steps: readonly StepLocation[]
    readonly status: 'open' | 'closed' | 'unknown'
  }
  export type ConversationLocation =
    | { readonly kind: 'session' }
    | { readonly kind: 'turn'; readonly turn: TurnLocation }
    | { readonly kind: 'step'; readonly turn: TurnLocation; readonly step: StepLocation }
    | { readonly kind: 'unresolved' }
  export interface ConversationViewNode {
    readonly key: string
    readonly kind: string
    readonly id: string
    readonly target: string
    readonly data: unknown
  }
  export interface ConversationViewSnapshotMap {}
  export interface MessageImagesOwnerProps {
    images: readonly { attachment: ImageAttachmentRef; label?: string }[]
    align?: 'start' | 'center'
    thumbnail?: boolean
    loadImage: (attachment: ImageAttachmentRef) => Promise<string>
  }
}

declare module '@deepseek-ai/dsh-client-ui-slots' {
  import type { ImageAttachmentRef } from '@deepseek-ai/dsh-attachment'
  import type { MessageImagesOwnerProps } from '@deepseek-ai/dsh-client-ui-conversation/client'

  export type SnapshotSelectorHook<T> = {
    <Selected>(selector: (value: T) => Selected): Selected
  }
  export type TranslateNS<NS extends string> = (key: string, params?: Record<string, string | number>) => string
  export interface PropsLocale<NS extends string> {
    t: TranslateNS<NS>
  }
  export type InjectFace<Injected> = unknown
  export interface PropsRuntime<Slot extends string> {}
  export interface PropsRenderSlots<Slot extends string> {
    renderSlot(slot: string, props?: Record<string, unknown>, options?: { only?: string; fallback?: unknown }): unknown
  }
  export interface ConvViewOwnerProps {
    inspectCall: ((callId: string) => void) | undefined
    viewRequest: { view: string; focus: string } | null
    openView: (view: string, focus: string) => void
    completeViewRequest: () => void
  }
  export interface ConversationViewActionEntry {
    readonly id: string
    readonly label: string
    readonly pinned: boolean
    readonly active?: boolean
  }
  /** Owner props of one 'conversation.session.header.views.actions' entry. */
  export interface ConversationSessionHeaderActionsOwnerProps {
    entries: readonly ConversationViewActionEntry[]
    onOpen: (id: string) => void
    onPinnedChange: (id: string, pinned: boolean) => void
    onDismiss: () => void
  }
  /** Merge-extensible slot map; the copied trajectory contract augments this. */
  export interface SlotMap {
    'conversation.view': { kind: 'list'; scope: 'session'; owner: ConvViewOwnerProps }
    'conversation.session.header.views.actions': {
      kind: 'list'
      scope: 'root'
      owner: ConversationSessionHeaderActionsOwnerProps
    }
  }
  export interface SessionStandardProps {}
  export interface LocaleNamespaceMap {}
  /** The slots service surface used by this plugin. */
  export interface SlotsService {
    inject(ownerSlot: string, factory: () => () => void): void
    register(options: Record<string, unknown>, component: unknown): () => void
    entries(slot: string): readonly { options: Record<string, unknown> }[]
    subscribe(slot: string, listener: () => void): () => void
  }
  export type { MessageImagesOwnerProps }
  export type { ImageAttachmentRef }
}
