/**
 * Client plugin body: register the chat-bubble replacement for the
 * `trajectory` conversation view, its locale dictionaries, and its stylesheet.
 * Everything is registered through the slot service's effect wrapper so
 * unloading the plugin restores the native ledger.
 */
import type { ImageAttachmentRef } from '@deepseek-ai/dsh-attachment'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import { NS, de, en, es, fr, ja, pt, ru, zh } from './dsh/locales.ts'
import { STYLE_ID, styles } from './styles.ts'
import { TrajectoryChatView } from './TrajectoryChatView.tsx'
import type { ClientSlotEntry, ClientContext, TrajectoryChatViewInjected } from './ui/view-types.ts'

/** Services required by this Client plugin. */
export const inject = ['slots', 'sessions', 'uiSession', 'uiConversation', 'locale']

const TRAJECTORY_VIEW_ID = 'trajectory'
const REFRESH_ENTRY_ID = 'trajectory-chat-refresh'

/**
 * The shipped ledger keeps its own `conversation.view` registration for the
 * same `trajectory` id. The slot renderer shadows same-id list entries by
 * priority, but the shell builds its tab roster from the *raw* entry ledger,
 * so leaving the native registration in place would show two 轨迹 tabs.
 *
 * While this plugin is active, hide the native registration's id from that
 * roster (`id: undefined` is skipped by the roster builder) and restore it on
 * disposal. Entries are matched by id and by component identity so this
 * plugin's own registration is never touched.
 */
function hideNativeEntries(entries: readonly ClientSlotEntry[], hidden: Map<ClientSlotEntry, unknown>): boolean {
  let changed = false
  for (const entry of entries) {
    if (entry.options.id !== TRAJECTORY_VIEW_ID) continue
    if (entry.component === TrajectoryChatView) continue
    if (!hidden.has(entry)) hidden.set(entry, entry.options.id)
    entry.options.id = undefined
    changed = true
  }
  return changed
}

/**
 * Install styles, dictionaries, the native-entry roster fix, and the view.
 * @param ctx - Client root context with slot, locale, session, and conversation services.
 */
export function apply(ctx: ClientContext): void {
  ctx.effect(() => {
    if (typeof document === 'undefined') return
    const selector = `style[data-plugin-css="${STYLE_ID}"]`
    if (document.querySelector(selector) !== null) return
    const tag = document.createElement('style')
    tag.dataset.plugin = '@local/trajectory-chat'
    tag.dataset.pluginCss = STYLE_ID
    tag.textContent = styles
    document.head.appendChild(tag)
    return () => { tag.remove() }
  }, 'trajectory-chat: stylesheet')

  ctx.effect(
    () => ctx.locale.register(NS, { zh, en, ja, es, fr, de, ru, pt }),
    'trajectory-chat: dictionaries',
  )
  const t = ctx.locale.bind(NS)

  let wrapDefault = false
  const stringWrapping = {
    getDefault: () => wrapDefault,
    setDefault: (value: boolean) => { wrapDefault = value },
  }

  // Remove the shipped ledger from the visible tab roster, whether it was
  // registered before this plugin or arrives later (e.g. a native HMR reload).
  const hidden = new Map<ClientSlotEntry, unknown>()
  ctx.effect(() => {
    hideNativeEntries(ctx.slots.entries('conversation.view'), hidden)
    let scheduled = false
    const reconcile = (): void => {
      if (scheduled) return
      scheduled = true
      queueMicrotask(() => {
        scheduled = false
        if (!hideNativeEntries(ctx.slots.entries('conversation.view'), hidden)) return
        // The roster builder and renderer subscribe to slot mutations; a
        // throwaway registration that is disposed in the same task refreshes
        // them without leaving a visible entry behind.
        const dispose = ctx.slots.register({
          name: 'conversation.view',
          id: REFRESH_ENTRY_ID,
          order: Number.MAX_SAFE_INTEGER,
        }, () => null)
        dispose()
      })
    }
    const unsubscribe = ctx.slots.subscribe('conversation.view', reconcile)
    reconcile()
    return () => {
      unsubscribe()
      for (const [entry, originalId] of hidden) {
        if (entry.options.id === undefined) entry.options.id = originalId
      }
      hidden.clear()
    }
  }, 'trajectory-chat: single trajectory tab')

  ctx.slots.inject('conversation.view', () => ctx.slots.register({
    name: 'conversation.view',
    id: TRAJECTORY_VIEW_ID,
    order: 10,
    // Same-id list entries shadow by lowest priority; -1 wins over the
    // shipped ledger (priority 0) without touching it. Disposing this
    // registration restores the native view.
    priority: -1,
    locale: NS,
    label: () => t('view.trajectory'),
    inject: (sessionId: SessionId): TrajectoryChatViewInjected => {
      const session = ctx.sessions.binding(sessionId)?.session
      if (session === undefined) {
        throw new Error(`trajectory-chat: session "${sessionId}" is unavailable`)
      }
      const trajectory = ctx.uiConversation.binding(sessionId).target('trajectory')
      return {
        loadOlder: async () => {
          const before = trajectory.getSnapshot()
          await session.loadOlder()
          return trajectory.getSnapshot() !== before
        },
        loadImage: Object.assign(
          (attachment: ImageAttachmentRef) => ctx.uiConversation.imageUrl(sessionId, attachment),
          { peek: (attachment: ImageAttachmentRef) => ctx.uiConversation.peekImageUrl(sessionId, attachment) },
        ),
        stringWrapping,
      }
    },
  }, TrajectoryChatView))
}
