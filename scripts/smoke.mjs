/**
 * Smoke test for the built browser artifact: load it through a minimal
 * `window.__ModuleLoader__` shim, run `apply` against a fake Client context to
 * capture the registered view component, then server-render that component
 * over representative finalized, streaming, and inspect snapshots.
 */
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const root = fileURLToPath(new URL('..', import.meta.url))

let definition
// Minimal DOM shim: mdast's character-reference decoder creates an <i> at
// module scope and reads innerHTML/textContent; the plugin's style effect
// needs querySelector/createElement on the injected style tag.
const decodeEntities = value => value
  .replace(/&amp;/g, '&')
  .replace(/&lt;/g, '<')
  .replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"')
  .replace(/&#39;/g, "'")
globalThis.document = {
  head: { appendChild() {} },
  querySelector() { return null },
  createElement(tag) {
    const element = {
      tagName: String(tag).toUpperCase(),
      dataset: {},
      style: {},
      textContent: '',
      innerHTML: '',
      remove() {},
    }
    Object.defineProperty(element, 'textContent', {
      configurable: true,
      get() {
        return tag === 'i' ? decodeEntities(element.innerHTML) : element._text ?? ''
      },
      set(value) {
        element._text = value
      },
    })
    return element
  },
}
// Replace the platform virtualizer with an unvirtualized stub so server
// rendering (which has no scroll element) still exercises every bubble.
const virtualizerStub = {
  useVirtualizer(options) {
    return {
      getTotalSize: () => options.count * 100,
      getVirtualItems: () => Array.from({ length: options.count }, (_, index) => ({
        index,
        key: options.getItemKey?.(index) ?? index,
        start: index * 100,
        size: 100,
      })),
      measureElement: () => {},
      scrollToIndex: () => {},
      scrollToOffset: () => {},
    }
  },
}
const requireShim = id => (id === '@tanstack/react-virtual' ? virtualizerStub : require(id))
const windowShim = {
  __ModuleLoader__: {
    load(def) { definition = def },
  },
}
const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
// eslint-disable-next-line no-new-func
const evaluate = new Function('window', 'require', source)
evaluate(windowShim, requireShim)

if (definition?.id !== '@local/trajectory-chat') {
  throw new Error(`unexpected module id: ${String(definition?.id)}`)
}
const plugin = definition.factory(requireShim)
if (typeof plugin.apply !== 'function' || !Array.isArray(plugin.inject)) {
  throw new Error('module did not export apply/inject')
}
console.log('module loaded:', definition.id, 'inject =', plugin.inject.join(', '))

let capturedView
const t = (key, params) => {
  if (params === undefined) return key
  return Object.entries(params).reduce((text, [name, value]) => text.replaceAll(`{${name}}`, String(value)), key)
}
// The shipped ledger's registration, already present before this plugin applies.
const nativeTrajectoryView = function NativeTrajectoryView() { return null }
const slotEntries = [{
  component: nativeTrajectoryView,
  options: { id: 'trajectory', order: 10, priority: 0, label: 'Trajectory' },
}]
const fakeCtx = {
  effect(fn) { const dispose = fn(); return typeof dispose === 'function' ? dispose : () => {} },
  locale: {
    register() { return () => {} },
    bind() { return t },
  },
  slots: {
    inject(ownerSlot, factory) {
      factory()
    },
    entries() { return slotEntries },
    subscribe() { return () => {} },
    register(options, component) {
      const entry = { component, options: { ...options } }
      slotEntries.push(entry)
      if (options.name === 'conversation.view' && options.id === 'trajectory') capturedView = component
      return () => {
        const index = slotEntries.indexOf(entry)
        if (index >= 0) slotEntries.splice(index, 1)
      }
    },
  },
  sessions: { binding: () => ({ session: { loadOlder: async () => {} } }) },
  uiConversation: {
    binding: () => ({
      target: () => ({ getSnapshot: () => snapshot, subscribe: () => () => {} }),
      activate: () => {},
    }),
    imageUrl: async () => '',
    peekImageUrl: () => undefined,
  },
}
plugin.apply(fakeCtx)
if (typeof capturedView !== 'function') throw new Error('view component was not registered')
const visibleTrajectoryEntries = slotEntries.filter(entry => entry.options.id === 'trajectory')
if (visibleTrajectoryEntries.length !== 1) {
  throw new Error(`expected one visible trajectory entry, got ${visibleTrajectoryEntries.length}`)
}
if (visibleTrajectoryEntries[0].component !== capturedView) throw new Error('visible trajectory entry is not this plugin')
if (slotEntries.find(entry => entry.component === nativeTrajectoryView)?.options.id !== undefined) {
  throw new Error('native trajectory entry was not hidden from the tab roster')
}
console.log('apply registered one visible trajectory view and hid the shipped duplicate')

const React = require('react')
const { renderToString } = require('react-dom/server')

const t0 = 1_700_000_000_000
const argsView = {
  raw: () => '{"path":"a.txt"}',
  prefix: () => '{"path":"a.txt"}',
  length: () => 17,
  isComplete: () => true,
  get: () => undefined,
}
const snapshot = {
  systemPrompts: [{ seq: 0, time: t0 - 100, turn: 0, step: 0, text: 'You are a helpful coding assistant.', update: false }],
  eventNodes: [
    { kind: 'user', seq: 1, time: t0, content: [{ type: 'text', text: 'Please read a.txt' }], source: {} },
    {
      kind: 'assistant', seq: 2, messageId: 'm1', time: t0 + 2000, turn: 1, step: 1,
      blocks: [
        { kind: 'reasoning', text: 'Let me open the file.' },
        { kind: 'text', text: 'Sure, reading it now.' },
        { kind: 'tool-call', callId: 'c1', name: 'read_file', argsRaw: '{"path":"a.txt"}' },
      ],
      usage: { inputTokens: 100, outputTokens: 30 },
      timing: { stepStartTime: t0 + 100, firstTokenTime: t0 + 300, completedTime: t0 + 2000 },
      providerMetadata: { provider: 'deepseek', model: 'deepseek-chat' },
      requestConfig: { provider: 'deepseek', model: 'deepseek-chat' },
    },
    {
      kind: 'tool-result', seq: 3, time: t0 + 2600, callId: 'c1', name: 'read_file', args: argsView,
      call: { name: 'read_file', argsRaw: '{"path":"a.txt"}' }, callTime: t0 + 2100,
      content: [{ type: 'text', text: 'file contents: hello' }], isError: false, subCalls: [],
    },
    {
      kind: 'context', seq: 4, time: t0 + 50, content: [{ type: 'text', text: 'Project convention: keep it simple.' }],
      source: {}, producer: { kind: 'inject' }, form: null,
    },
  ],
  eventLocations: new Map(),
  requests: [],
  callSchemas: new Map([['c1', { name: 'read_file', description: 'Read a file', parameters: { type: 'object', properties: { path: { type: 'string' } } } }]]),
  partial: null,
  runningCalls: [],
}

const props = {
  sessionId: 'session-smoke',
  useSession: selector => selector({ openState: 'ready', loadingOlder: false, hasMore: false }),
  useTrajectory: selector => selector(snapshot),
  loadOlder: async () => false,
  loadImage: Object.assign(async () => '', { peek: () => undefined }),
  stringWrapping: { getDefault: () => false, setDefault: () => {} },
  viewRequest: null,
  completeViewRequest: () => {},
  inspectCall: undefined,
  openView: () => {},
  t,
}

const html = renderToString(React.createElement(capturedView, props))
for (const required of ['tc-root', 'tc-bubble', 'data-role="user"', 'data-role="assistant"', 'data-role="system"', 'tc-fold', 'fold.contexts', 'fold.tools', 'tc-duration', 'tc-row', 'layout.initialSystemPrompt', 'record.systemPrompt', 'details.toolCalls', 'Let me open the file.']) {
  if (!html.includes(required)) throw new Error(`finalized render missing ${required}`)
}
console.log('finalized render ok:', html.length, 'chars')

// Streaming partial + running tool call.
const streaming = {
  ...snapshot,
  partial: {
    turn: 2, step: 1,
    blocks: [{ kind: 'text', text: 'Working on it...' }],
    timing: { stepStartTime: Date.now() - 1500, firstTokenTime: Date.now() - 1200 },
  },
  runningCalls: [{
    phase: 'start', callId: 'c2', name: 'bash', argsRaw: '{"cmd":"ls"}', args: argsView,
    turn: 2, step: 1, time: Date.now() - 1000, subCalls: [],
  }],
}
const streamingHtml = renderToString(React.createElement(capturedView, {
  ...props,
  useTrajectory: selector => selector(streaming),
}))
for (const required of ['data-status="running"', 'Working on it...', 'tc-duration']) {
  if (!streamingHtml.includes(required)) throw new Error(`streaming render missing ${required}`)
}
console.log('streaming render ok:', streamingHtml.length, 'chars')

// Inspect focus is harmless during server render (effects do not run).
const inspectHtml = renderToString(React.createElement(capturedView, {
  ...props,
  viewRequest: { view: 'trajectory', focus: 'c1' },
}))
if (!inspectHtml.includes('tc-root')) throw new Error('inspect render failed')
console.log('inspect render ok')
console.log('SMOKE OK', root)
