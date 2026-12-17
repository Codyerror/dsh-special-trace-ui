/**
 * Code surface for the trajectory chat plugin: a fenced markdown block with
 * an optional language label and copy affordance, plus a line-numbered
 * variant for program-tool sources. Highlighting comes from the plugin's
 * trimmed shiki singleton; unsupported languages render plain monospace.
 */
import { memo, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import clsx from 'clsx'
import { highlightLines } from './highlight.ts'

/** Clipboard write with a graceful denial fallback. */
export function writeClipboard(text: string): Promise<boolean> {
  if (typeof navigator === 'undefined' || navigator.clipboard === undefined) {
    return Promise.resolve(false)
  }
  return navigator.clipboard.writeText(text).then(() => true, () => false)
}

function CopyButton({ text, copyLabel, copiedLabel }: {
  text: string
  copyLabel: string
  copiedLabel: string
}): ReactNode {
  const [copied, setCopied] = useState(false)
  return (
    <button
      type="button"
      className="tcm-copyBtn"
      data-copied={copied || undefined}
      aria-label={copied ? copiedLabel : copyLabel}
      title={copied ? copiedLabel : copyLabel}
      onClick={() => {
        void writeClipboard(text).then((ok) => {
          if (!ok) return
          setCopied(true)
          setTimeout(() => { setCopied(false) }, 1_500)
        })
      }}
    >
      {copied ? '✓' : '⧉'}
    </button>
  )
}

/** Plain fallback when no grammar registered: one text node per line. */
function PlainLines({ code }: { code: string }): ReactNode {
  const lines = code.replace(/\n$/, '').split('\n')
  return (
    <>
      {lines.map((line, index) => (
        <span key={index} className="tcm-line">
          {line}
          {index < lines.length - 1 ? '\n' : null}
        </span>
      ))}
    </>
  )
}

/** A fenced code block: optional header with language label and copy button. */
export const FenceCodeBlock = memo(function FenceCodeBlock({
  lang, code, labels, showHeader = true,
}: {
  lang?: string | undefined
  code: string
  labels: { copyLabel: string; copiedLabel: string }
  showHeader?: boolean
}) {
  const spans = useMemo(() => highlightLines(code, lang), [code, lang])
  return (
    <div className="tcm-fence" data-lang={lang}>
      {showHeader && (
        <div className="tcm-fenceHeader">
          <span className="tcm-fenceLang">{lang ?? 'text'}</span>
          <CopyButton text={code} copyLabel={labels.copyLabel} copiedLabel={labels.copiedLabel} />
        </div>
      )}
      <pre className="tcm-fencePre">
        <code>{spans === undefined ? <PlainLines code={code} /> : spans.map((line, index) => (
          <span key={index} className="tcm-line">
            {line.map((span, spanIndex) => (
              <span key={spanIndex} style={span.style}>{span.text}</span>
            ))}
            {index < spans.length - 1 ? '\n' : null}
          </span>
        ))}</code>
      </pre>
    </div>
  )
})

/** A line-numbered code view for program-tool sources. */
export const LineNumberedCode = memo(function LineNumberedCode({
  code, lang, labels, wrapped = false,
}: {
  code: string
  lang?: string | undefined
  labels: { copyLabel: string; copiedLabel: string }
  wrapped?: boolean
}) {
  const spans = useMemo(() => highlightLines(code, lang), [code, lang])
  const plainLines = useMemo(() => code.replace(/\n$/, '').split('\n'), [code])
  const highlighted = spans ?? plainLines.map(line => [{ text: line, style: {} }])
  return (
    <div className={clsx('tcm-fence', 'tcm-fenceNumbered')} data-lang={lang} data-wrap={wrapped || undefined}>
      <div className="tcm-fenceHeader">
        <span className="tcm-fenceLang">{lang ?? 'text'}</span>
        <CopyButton text={code} copyLabel={labels.copyLabel} copiedLabel={labels.copiedLabel} />
      </div>
      <pre className="tcm-fencePre">
        <code>
          {highlighted.map((line, index) => (
            <span key={index} className="tcm-line">
              <span className="tcm-lineNo" aria-hidden="true">{index + 1}</span>
              <span className="tcm-lineBody">
                {line.map((span, spanIndex) => (
                  <span key={spanIndex} style={span.style}>{span.text}</span>
                ))}
              </span>
              {index < highlighted.length - 1 ? '\n' : null}
            </span>
          ))}
        </code>
      </pre>
    </div>
  )
})
