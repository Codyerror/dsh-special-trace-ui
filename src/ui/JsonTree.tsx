/**
 * Compact JSON tree inspector for the trajectory chat plugin. Renders
 * collapsible rows with inline previews, per-row copy affordances, and an
 * optional line-wrapping toggle — the display surface the ledger's payload
 * and schema tabs need, without the host primitives' menu chrome.
 */
import { memo, useEffect, useId, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import clsx from 'clsx'
import { writeClipboard } from '../md/CodeBlock.tsx'

/** Display copy for the tree's copy affordance. */
export interface JsonTreeLabels {
  copyValue: string
  copyJson: string
  copyPath: string
  copyPrettyJson: string
  copyCompactJson: string
  copied: string
  copyFailed: string
  collapseNode: string
  expandNode: string
}

const OBJECT_PREVIEW_LIMIT = 4
const ARRAY_PREVIEW_LIMIT = 5
const PREVIEW_DEPTH_LIMIT = 2

type JsonPath = readonly (string | number)[]

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function previewValue(value: unknown, depth: number): string {
  if (depth > PREVIEW_DEPTH_LIMIT) return '…'
  if (Array.isArray(value)) {
    const items = value.slice(0, ARRAY_PREVIEW_LIMIT).map(item => previewValue(item, depth + 1))
    const more = value.length > ARRAY_PREVIEW_LIMIT ? `, … +${value.length - ARRAY_PREVIEW_LIMIT}` : ''
    return `[${items.join(', ')}${more}]`
  }
  if (isObject(value)) {
    const entries = Object.entries(value).slice(0, OBJECT_PREVIEW_LIMIT)
    const items = entries.map(([key, item]) => `${key}: ${previewValue(item, depth + 1)}`)
    const more = Object.keys(value).length > OBJECT_PREVIEW_LIMIT
      ? `, … +${Object.keys(value).length - OBJECT_PREVIEW_LIMIT}`
      : ''
    return `{${items.join(', ')}${more}}`
  }
  if (typeof value === 'string') return value.length > 24 ? `"${value.slice(0, 24)}…"` : JSON.stringify(value)
  return String(value)
}

function pathToString(path: JsonPath): string {
  let out = '$'
  for (const segment of path) {
    out += typeof segment === 'number' ? `[${segment}]` : `.${segment}`
  }
  return out
}

function RowCopy({ text, labels, title }: { text: string; labels: JsonTreeLabels; title: string }): ReactNode {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle')
  useEffect(() => {
    if (state === 'idle') return
    const timer = setTimeout(() => { setState('idle') }, 1_500)
    return () => { clearTimeout(timer) }
  }, [state])
  return (
    <button
      type="button"
      className="tcj-rowCopy"
      data-state={state}
      aria-label={state === 'copied' ? labels.copied : state === 'failed' ? labels.copyFailed : title}
      title={state === 'copied' ? labels.copied : state === 'failed' ? labels.copyFailed : title}
      onClick={(event) => {
        event.stopPropagation()
        void writeClipboard(text).then((ok) => { setState(ok ? 'copied' : 'failed') })
      }}
    >
      {state === 'copied' ? '✓' : '⧉'}
    </button>
  )
}

function PrimitiveRow({ name, path, value, labels, wrapping }: {
  name: string | number | undefined
  path: JsonPath
  value: unknown
  labels: JsonTreeLabels
  wrapping: boolean
}): ReactNode {
  const text = typeof value === 'string' ? value : JSON.stringify(value) ?? 'undefined'
  const compact = JSON.stringify(value)
  return (
    <div className="tcj-row" style={{ paddingLeft: `${path.length * 14}px` }}>
      {name !== undefined && <span className="tcj-key">{String(name)}:</span>}
      <span className={clsx('tcj-value', typeof value === 'string' && 'tcj-string')} data-wrap={wrapping || undefined}>
        {typeof value === 'string' ? text : compact}
      </span>
      <RowCopy text={typeof value === 'string' ? text : compact} labels={labels} title={labels.copyValue} />
    </div>
  )
}

function ContainerRow({ name, path, entries, kind, labels, wrapping }: {
  name: string | number | undefined
  path: JsonPath
  entries: readonly (readonly [string | number, unknown])[]
  kind: 'object' | 'array'
  labels: JsonTreeLabels
  wrapping: boolean
}): ReactNode {
  const [expanded, setExpanded] = useState(false)
  const regionId = useId()
  const openBracket = kind === 'object' ? '{' : '['
  const closeBracket = kind === 'object' ? '}' : ']'
  const preview = previewValue(
    kind === 'object' ? Object.fromEntries(entries) : entries.map(([, value]) => value),
    0,
  )
  return (
    <div className="tcj-container">
      <div className="tcj-row" style={{ paddingLeft: `${path.length * 14}px` }}>
        <button
          type="button"
          className="tcj-expander"
          aria-expanded={expanded}
          aria-controls={regionId}
          aria-label={expanded ? labels.collapseNode : labels.expandNode}
          onClick={() => { setExpanded(current => !current) }}
        >
          <span className={clsx('tcj-chev', expanded && 'tcj-chevOpen')} aria-hidden="true">▸</span>
        </button>
        {name !== undefined && <span className="tcj-key">{String(name)}:</span>}
        <span className="tcj-bracket">{openBracket}</span>
        {!expanded && (
          <button type="button" className="tcj-preview" onClick={() => { setExpanded(true) }}>
            {entries.length === 0 ? closeBracket : `${preview} ${closeBracket} (${entries.length})`}
          </button>
        )}
        <RowCopy
          text={JSON.stringify(kind === 'object' ? Object.fromEntries(entries) : entries.map(([, value]) => value), null, 2)}
          labels={labels}
          title={labels.copyPrettyJson}
        />
      </div>
      {expanded && (
        <div id={regionId} role="group">
          {entries.map(([key, value]) => (
            <JsonNode key={String(key)} name={key} path={[...path, key]} value={value} labels={labels} wrapping={wrapping} />
          ))}
          <div className="tcj-row" style={{ paddingLeft: `${path.length * 14}px` }}>
            <span className="tcj-bracket">{closeBracket}</span>
          </div>
        </div>
      )}
    </div>
  )
}

function JsonNode({ name, path, value, labels, wrapping }: {
  name: string | number | undefined
  path: JsonPath
  value: unknown
  labels: JsonTreeLabels
  wrapping: boolean
}): ReactNode {
  if (Array.isArray(value)) {
    return (
      <ContainerRow
        name={name}
        path={path}
        kind="array"
        entries={value.map((item, index) => [index, item] as const)}
        labels={labels}
        wrapping={wrapping}
      />
    )
  }
  if (isObject(value)) {
    return (
      <ContainerRow
        name={name}
        path={path}
        kind="object"
        entries={Object.entries(value)}
        labels={labels}
        wrapping={wrapping}
      />
    )
  }
  return <PrimitiveRow name={name} path={path} value={value} labels={labels} wrapping={wrapping} />
}

/** Props for one JSON tree. */
export interface JsonTreeProps {
  data: unknown
  label?: string | undefined
  labels: JsonTreeLabels
  stringWrapping?: { getDefault(): boolean; setDefault(value: boolean): void } | undefined
  collapsedStringLines?: number | undefined
  className?: string | undefined
}

/** Render a JSON value as an expandable, copyable tree. */
export const JsonTree = memo(function JsonTree({
  data, label, labels, stringWrapping, className,
}: JsonTreeProps): ReactNode {
  const [wrapped, setWrapped] = useState(() => stringWrapping?.getDefault() ?? false)
  const rootEntries = useMemo<(readonly [string | number, unknown])[]>(() => {
    if (Array.isArray(data)) return data.map((item, index) => [index, item] as const)
    if (isObject(data)) return Object.entries(data)
    return []
  }, [data])
  const isContainer = rootEntries.length > 0 || Array.isArray(data) || isObject(data)
  return (
    <div className={clsx('tcj-tree', className)}>
      {(label !== undefined || stringWrapping !== undefined) && (
        <div className="tcj-treeHeader">
          {label !== undefined && <span className="tcj-treeLabel">{label}</span>}
          {stringWrapping !== undefined && (
            <button
              type="button"
              className="tcj-wrapToggle"
              aria-pressed={wrapped}
              onClick={() => {
                const next = !wrapped
                setWrapped(next)
                stringWrapping.setDefault(next)
              }}
            >
              ⤶
            </button>
          )}
        </div>
      )}
      {isContainer
        ? (
          <ContainerRow
            name={undefined}
            path={[]}
            kind={Array.isArray(data) ? 'array' : 'object'}
            entries={rootEntries}
            labels={labels}
            wrapping={wrapped}
          />
        )
        : (
          <PrimitiveRow name={undefined} path={[]} value={data} labels={labels} wrapping={wrapped} />
        )}
    </div>
  )
})
