/**
 * Plugin-owned stylesheet. Every class carries the plugin's `tc` / `tcc` /
 * `tcm` / `tcj` prefix so it cannot collide with host styles; colors resolve
 * exclusively through the host `--dsw-alias-*` and `--shiki-*` theme tokens.
 * Injected once by the Client entry in an effect and removed on disposal.
 */
export const STYLE_ID = '@local/trajectory-chat/styles'

export const styles = String.raw`
/* ============================================================
 * Root layout + toolbar
 * ============================================================ */
.tc-root {
  isolation: isolate;
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  width: 100%;
  box-sizing: border-box;
  overflow: hidden;
  font-family: var(--dsw-font-family);
  font-size: 13px;
  line-height: 1.65;
  color: var(--dsw-alias-label-primary);
  background: var(--dsw-alias-bg-base);
}
.tc-root *, .tc-root *::before, .tc-root *::after { box-sizing: border-box; }

.tc-toolbar {
  flex: none;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 20px;
  min-height: 44px;
  background: var(--dsw-alias-bg-layer-1);
  border-bottom: 1px solid var(--dsw-alias-border-l1);
}
.tc-search {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex: 0 1 260px;
  min-width: 120px;
  height: 28px;
  padding: 0 8px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 8px;
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-tertiary);
}
.tc-search:focus-within { border-color: var(--dsw-alias-state-business-primary); }
.tc-searchIcon { flex: none; font-size: 13px; line-height: 1; }
.tc-searchInput {
  flex: 1;
  min-width: 0;
  border: 0;
  outline: 0;
  background: transparent;
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 12px;
}
.tc-searchInput::placeholder { color: var(--dsw-alias-label-caption); }
.tc-searchCount {
  flex: none;
  font-family: var(--ds-font-family-code);
  font-size: 11px;
  color: var(--dsw-alias-label-tertiary);
}
.tc-legend {
  display: inline-flex;
  align-items: center;
  gap: 12px;
  margin-left: auto;
  font-size: 11px;
  color: var(--dsw-alias-label-tertiary);
  white-space: nowrap;
}
.tc-legendItem { display: inline-flex; align-items: center; gap: 5px; }
.tc-recordCount {
  flex: none;
  font-family: var(--ds-font-family-code);
  font-size: 11px;
  color: var(--dsw-alias-label-caption);
  white-space: nowrap;
}

/* ============================================================
 * Stream + virtual rows
 * ============================================================ */
.tc-streamWrap {
  position: relative;
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}
.tc-historyBar {
  flex: none;
  display: flex;
  justify-content: center;
  padding: 8px 20px 0;
}
.tc-historyButton {
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 99px;
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 12px;
  padding: 3px 14px;
  cursor: pointer;
}
.tc-historyButton:hover:not(:disabled) {
  color: var(--dsw-alias-label-primary);
  background: var(--dsw-alias-interactive-bg-hover);
}
.tc-historyButton:disabled { opacity: 0.6; cursor: default; }
.tc-stream {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 18px 0 calc(var(--dsh-composer-height, 152px) + 28px);
  scrollbar-width: thin;
  scrollbar-color: var(--dsw-alias-scrollbar-bg-l1) transparent;
}
.tc-stream:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: -2px; }
.tc-streamInner {
  position: relative;
  width: 100%;
}
.tc-virtualItem {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  padding-bottom: 14px;
}
.tc-state {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 32px;
  color: var(--dsw-alias-label-tertiary);
  font-size: 13px;
}
.tc-jumpLatest {
  position: absolute;
  right: 24px;
  bottom: calc(var(--dsh-composer-height, 152px) + 36px);
  z-index: 2;
  border: 1px solid var(--dsw-alias-border-l3);
  border-radius: 99px;
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-secondary);
  box-shadow: 0 2px 8px var(--dsw-alias-bg-mask-2);
  font: inherit;
  font-size: 12px;
  padding: 5px 14px;
  cursor: pointer;
}
.tc-jumpLatest:hover { color: var(--dsw-alias-label-primary); }

.tc-divider {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  height: 36px;
  color: var(--dsw-alias-label-caption);
  font-size: 11px;
  user-select: none;
}
.tc-divider::before, .tc-divider::after {
  content: "";
  width: 64px;
  height: 1px;
  background: var(--dsw-alias-border-l2);
}

/* ============================================================
 * Bubble rows and bubbles
 * ============================================================ */
.tc-row {
  display: flex;
  width: 100%;
  /* 100px of breathing room in total (50 each side); the bubble itself is
     fluid, so opening a sidebar narrows it automatically. */
  padding-inline: 50px;
}
.tc-row[data-role="user"] { justify-content: flex-end; }
.tc-row[data-role="assistant"],
.tc-row[data-role="system"],
.tc-row[data-role="init"] { justify-content: flex-start; }
.tc-row[data-dim="true"] { opacity: 0.32; transition: opacity 0.15s ease; }

.tc-bubble {
  width: 100%;
  max-width: 100%;
  min-width: 0;
  display: flex;
  flex-direction: column;
  padding: 10px 14px 8px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 14px;
  background: var(--dsw-alias-bg-layer-2);
}
.tc-row[data-role="user"] .tc-bubble {
  background: color-mix(in srgb, var(--dsw-alias-state-business-primary) 14%, var(--dsw-alias-bg-layer-2));
  border-color: color-mix(in srgb, var(--dsw-alias-state-business-primary) 28%, transparent);
  border-bottom-right-radius: 4px;
}
.tc-row[data-role="assistant"] .tc-bubble { border-bottom-left-radius: 4px; }
.tc-row[data-role="system"] .tc-bubble,
.tc-row[data-role="init"] .tc-bubble {
  max-width: 100%;
  width: 100%;
  background: transparent;
  border-style: dashed;
  border-color: var(--dsw-alias-border-l3);
  padding: 8px 14px 6px;
}

.tc-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
  font-size: 11px;
}
.tc-role {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 1px 8px;
  border-radius: 99px;
  font-weight: 600;
  letter-spacing: 0.04em;
  white-space: nowrap;
}
.tc-role::before {
  content: "";
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
}
.tc-role--system, .tc-role--init {
  color: var(--dsw-alias-label-tertiary);
  background: var(--dsw-alias-bg-layer-3);
}
.tc-role--user {
  color: var(--dsw-alias-state-business-primary);
  background: color-mix(in srgb, var(--dsw-alias-state-business-primary) 16%, transparent);
}
.tc-role--assistant {
  color: var(--dsw-alias-state-done-primary);
  background: color-mix(in srgb, var(--dsw-alias-state-done-primary) 14%, transparent);
}
.tc-row[data-role="system"] .tc-role,
.tc-row[data-role="init"] .tc-role {
  background: none;
  padding-left: 0;
}
.tc-headMeta {
  color: var(--dsw-alias-label-caption);
  font-family: var(--ds-font-family-code);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.tc-body { min-width: 0; }
.tc-initBody {
  margin: 0;
  color: var(--dsw-alias-label-tertiary);
  font-size: 12px;
}

/* Bubble foot: status + elapsed badge (bottom right). */
.tc-foot {
  display: flex;
  align-items: center;
  gap: 6px;
  align-self: flex-end;
  margin-top: 6px;
  font-size: 11px;
  color: var(--dsw-alias-label-tertiary);
}
.tc-status { display: inline-flex; align-items: center; gap: 5px; }
.tc-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  flex: none;
  background: var(--dsw-alias-label-dimmed);
}
.tc-row[data-status="success"] .tc-dot,
.tc-dot[data-status="success"],
.tc-row[data-status="success"] .tc-statusText { color: var(--dsw-alias-state-success-primary); }
.tc-row[data-status="success"] .tc-dot, .tc-dot[data-status="success"] { background: var(--dsw-alias-state-success-primary); }
.tc-row[data-status="failed"] .tc-dot,
.tc-dot[data-status="failed"] { background: var(--dsw-alias-state-error-primary); }
.tc-row[data-status="failed"] .tc-statusText,
.tc-dot[data-status="failed"] { color: var(--dsw-alias-state-error-primary); }
.tc-row[data-status="running"] .tc-statusText,
.tc-dot[data-status="running"] { color: var(--dsw-alias-state-business-primary); }
.tc-row[data-status="running"] .tc-dot,
.tc-dot[data-status="running"] {
  background: var(--dsw-alias-state-business-primary);
  animation: tc-pulse 1.1s ease-in-out infinite;
}
.tc-row[data-status="unknown"] .tc-dot,
.tc-dot[data-status="unknown"] { background: var(--dsw-alias-label-dimmed); }
@keyframes tc-pulse { 50% { opacity: 0.35; transform: scale(0.8); } }
.tc-sep { color: var(--dsw-alias-label-dimmed); }
.tc-duration {
  font-family: var(--ds-font-family-code);
  font-size: 11px;
  padding: 0 6px;
  border-radius: 4px;
  background: var(--dsw-alias-bg-layer-3);
  color: var(--dsw-alias-label-secondary);
  font-variant-numeric: tabular-nums;
}

/* ============================================================
 * Fold groups (native details)
 * ============================================================ */
.tc-fold, .tc-promptDetails {
  margin-top: 8px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 10px;
  background: var(--dsw-alias-bg-base);
  overflow: hidden;
}
.tc-foldSummary, .tc-promptSummary {
  list-style: none;
  cursor: pointer;
  user-select: none;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 12px;
  font-size: 12px;
  color: var(--dsw-alias-label-secondary);
}
.tc-foldSummary::-webkit-details-marker, .tc-promptSummary::-webkit-details-marker { display: none; }
.tc-foldSummary:hover, .tc-promptSummary:hover { color: var(--dsw-alias-label-primary); }
.tc-foldSummary:focus-visible, .tc-promptSummary:focus-visible {
  outline: 2px solid var(--dsw-alias-state-business-primary);
  outline-offset: -2px;
}
.tc-foldChev {
  flex: none;
  color: var(--dsw-alias-label-caption);
  transition: transform 0.15s ease;
}
details[open] > summary > .tc-foldChev { transform: rotate(90deg); }
.tc-foldCount {
  font-family: var(--ds-font-family-code);
  color: var(--dsw-alias-label-tertiary);
}
.tc-foldBody {
  padding: 2px 12px 10px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.tc-promptBody { padding: 2px 12px 10px; display: flex; flex-direction: column; gap: 10px; }
.tc-auxItem { border-top: 1px solid var(--dsw-alias-border-l1); padding-top: 8px; min-width: 0; }
.tc-auxItem:first-child { border-top: 0; padding-top: 2px; }
.tc-auxHead { display: flex; align-items: center; gap: 8px; font-size: 12px; min-width: 0; }
.tc-auxKind { flex: none; font-weight: 600; letter-spacing: 0.04em; }
.tc-auxKind--tool, .tc-auxKind--subtool { color: var(--dsw-alias-state-warn-label); }
.tc-auxKind--context { color: var(--dsw-alias-state-success-primary); }
.tc-auxKind--compacted { color: var(--dsw-alias-label-tertiary); }
.tc-auxName {
  min-width: 0;
  flex: 1;
  color: var(--dsw-alias-label-secondary);
  font-family: var(--ds-font-family-code);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.tc-auxStatus { flex: none; font-size: 11px; color: var(--dsw-alias-label-tertiary); }
.tc-auxStatus[data-status="success"] { color: var(--dsw-alias-state-success-primary); }
.tc-auxStatus[data-status="failed"] { color: var(--dsw-alias-state-error-primary); }
.tc-auxStatus[data-status="running"] { color: var(--dsw-alias-state-business-primary); }
.tc-auxBody { min-width: 0; }

/* ============================================================
 * Shared content chrome (tcc / tcj / tcm)
 * ============================================================ */
.tc-root pre {
  margin: 8px 0;
  padding: 10px 12px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 6px;
  background: var(--dsw-alias-markdown-code-block);
  color: var(--dsw-alias-label-primary);
  font: 12px/1.6 var(--ds-font-family-code);
  overflow-x: auto;
  white-space: pre;
}
.tc-root code { font-family: var(--ds-font-family-code); font-size: 0.92em; }
.tc-root a { color: var(--dsw-alias-link); text-decoration: none; }
.tc-root a:hover { text-decoration: underline; }
.tc-root img { max-width: 100%; }
.tc-root table { border-collapse: collapse; margin: 8px 0; font-size: 12px; }
.tc-root th, .tc-root td {
  border: 1px solid var(--dsw-alias-border-l2);
  padding: 4px 10px;
  text-align: left;
}
.tc-root th { background: var(--dsw-alias-bg-layer-1); }
.tc-root blockquote {
  margin: 6px 0;
  padding: 2px 0 2px 10px;
  border-left: 2px solid var(--dsw-alias-border-l3);
  color: var(--dsw-alias-label-secondary);
}
.tc-root hr { border: 0; border-top: 1px solid var(--dsw-alias-border-l2); margin: 10px 0; }

.tcm-markdown { min-width: 0; overflow-wrap: anywhere; }
.tcm-markdown > :first-child { margin-top: 0; }
.tcm-markdown > :last-child { margin-bottom: 0; }
.tcm-markdown h1, .tcm-markdown h2, .tcm-markdown h3,
.tcm-markdown h4, .tcm-markdown h5, .tcm-markdown h6 {
  margin: 12px 0 6px;
  font-weight: 600;
  line-height: 1.4;
}
.tcm-markdown h1 { font-size: 18px; }
.tcm-markdown h2 { font-size: 16px; }
.tcm-markdown h3 { font-size: 14px; }
.tcm-markdown h4, .tcm-markdown h5, .tcm-markdown h6 { font-size: 13px; }
.tcm-markdown p { margin: 0 0 6px; }
.tcm-markdown p:last-child { margin-bottom: 0; }
.tcm-markdown ul, .tcm-markdown ol { margin: 4px 0 8px; padding-left: 20px; }
.tcm-markdown li { margin: 2px 0; }
.tcm-markdown li > p { margin: 0; }
.tcm-markdown :not(pre) > code {
  padding: 1px 4px;
  border-radius: 4px;
  background: var(--dsw-alias-markdown-inline-code);
  font-family: var(--ds-font-family-code);
  font-size: 0.9em;
}
.tcm-compact { font-size: 12px; line-height: 1.6; color: var(--dsw-alias-label-secondary); }
.tcm-tableScroll { max-width: 100%; overflow-x: auto; margin: 8px 0; }
.tcm-tableFill { width: 100%; border-collapse: collapse; }
.tcm-linkGlyph { margin-left: 2px; font-size: 0.85em; color: var(--dsw-alias-label-tertiary); }
.tcm-fileMention { display: inline-flex; align-items: center; gap: 3px; }
.tcm-image { display: block; max-width: 100%; border-radius: 8px; border: 1px solid var(--dsw-alias-border-l1); }
.tcm-imageAlt { color: var(--dsw-alias-label-tertiary); font-size: 12px; }
.tcm-footnotes { margin-top: 12px; padding-top: 8px; border-top: 1px solid var(--dsw-alias-border-l2); font-size: 12px; }
.tcm-srOnly {
  position: absolute;
  width: 1px; height: 1px;
  padding: 0; margin: -1px;
  overflow: hidden; clip: rect(0, 0, 0, 0);
  white-space: nowrap; border: 0;
}

/* Fenced code / line-numbered code */
.tcm-fence {
  margin: 8px 0;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 8px;
  background: var(--dsw-alias-markdown-code-block);
  overflow: hidden;
}
.tc-root .tcm-fence { margin: 8px 0; }
.tcm-fenceHeader {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 3px 8px 3px 12px;
  border-bottom: 1px solid var(--dsw-alias-border-l1);
  font-size: 11px;
  color: var(--dsw-alias-label-tertiary);
}
.tcm-fenceLang { font-family: var(--ds-font-family-code); flex: 1; min-width: 0; }
.tcm-copyBtn {
  border: 0;
  background: transparent;
  color: var(--dsw-alias-label-tertiary);
  cursor: pointer;
  font-size: 12px;
  line-height: 1;
  padding: 3px 5px;
  border-radius: 4px;
}
.tcm-copyBtn:hover { color: var(--dsw-alias-label-primary); background: var(--dsw-alias-interactive-bg-hover); }
.tcm-fencePre { margin: 0 !important; border: 0 !important; border-radius: 0 !important; background: transparent !important; }
.tcm-line { display: inline; }
.tcm-fenceNumbered .tcm-line { display: block; }
.tcm-lineNo {
  display: inline-block;
  width: 2.6em;
  margin-right: 10px;
  text-align: right;
  color: var(--dsw-alias-label-caption);
  user-select: none;
}
.tcm-lineBody { white-space: pre; }
.tcm-fence[data-wrap] .tcm-lineBody { white-space: pre-wrap; }

/* Tool / attachment content */
.tcc-markdown { min-width: 0; }
.tcc-raw { white-space: pre-wrap; word-break: break-word; }
.tcc-empty { margin: 0; color: var(--dsw-alias-label-tertiary); font-size: 12px; }
.tcc-assistant { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.tcc-thinking {
  border-left: 2px solid var(--dsw-alias-border-l2);
  padding: 2px 0 2px 10px;
  margin: 2px 0 4px;
  color: var(--dsw-alias-label-tertiary);
  font-size: 12px;
}
.tcc-thinkingToggle {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  border: 0;
  background: transparent;
  color: var(--dsw-alias-label-tertiary);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
  padding: 0;
}
.tcc-thinkingToggle:hover { color: var(--dsw-alias-label-primary); }
.tcc-chev { display: inline-block; transition: transform 0.15s ease; }
.tcc-chevOpen, .tcj-chevOpen { transform: rotate(90deg); }
.tcc-toolChips { list-style: none; margin: 6px 0 0; padding: 0; display: flex; flex-wrap: wrap; gap: 6px; }
.tc-toolChipsBody { margin: 0; padding: 2px 12px 10px; }
.tcc-toolChip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  max-width: 100%;
  padding: 2px 8px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 99px;
  background: var(--dsw-alias-bg-layer-1);
  font-size: 11px;
  color: var(--dsw-alias-label-secondary);
}
.tcc-toolChipName { font-family: var(--ds-font-family-code); color: var(--dsw-alias-state-warn-label); }
.tcc-toolChipArgs {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--dsw-alias-label-tertiary);
  font-family: var(--ds-font-family-code);
}
.tcc-attachments { list-style: none; margin: 6px 0 0; padding: 0; display: flex; flex-direction: column; gap: 4px; }
.tcc-attachmentRow { display: flex; align-items: center; gap: 6px; min-width: 0; font-size: 12px; }
.tcc-attachmentIcon { flex: none; }
.tcc-attachmentName { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.tcc-attachmentMeta { flex: none; color: var(--dsw-alias-label-tertiary); font-size: 11px; }
.tcc-toolCall { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.tcc-sectionTitle {
  margin: 4px 0 2px;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.04em;
  color: var(--dsw-alias-label-tertiary);
}
.tcc-payload { margin: 0; }
.tcc-errorPayload { color: var(--dsw-alias-state-error-primary); }
.tcc-resultBlocks { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.tcc-messageImages { min-width: 0; }
.tcc-resultText { white-space: pre-wrap; word-break: break-word; margin: 0 !important; }
.tcc-systemText { margin: 0; color: var(--dsw-alias-label-secondary); font-size: 12px; }
.tcc-toolCatalog { display: flex; flex-direction: column; gap: 6px; }
.tcc-toolCatalogItem { border: 1px solid var(--dsw-alias-border-l1); border-radius: 8px; overflow: hidden; }
.tcc-toolCatalogSummary {
  list-style: none;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 5px 10px;
  font-size: 12px;
  color: var(--dsw-alias-label-secondary);
}
.tcc-toolCatalogSummary::-webkit-details-marker { display: none; }
.tcc-toolCatalogName { flex: none; font-family: var(--ds-font-family-code); color: var(--dsw-alias-state-warn-label); }
.tcc-toolCatalogDesc {
  min-width: 0;
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--dsw-alias-label-tertiary);
}
.tcc-toolCatalogBody { padding: 2px 10px 8px; }
.tcc-diffSections { display: flex; flex-direction: column; gap: 8px; }
.tcc-diffSection { min-width: 0; }
.tcc-diff { white-space: pre; overflow-x: auto; font-size: 12px; }
.tcc-diff-added { color: var(--dsw-alias-state-success-primary); background: var(--dsw-alias-code-diff-added); }
.tcc-diff-removed { color: var(--dsw-alias-state-error-primary); background: var(--dsw-alias-code-diff-deleted); }
.tcc-diff-meta { color: var(--dsw-alias-label-tertiary); }
.tcc-diff-context { color: var(--dsw-alias-label-secondary); }

/* JSON tree */
.tcj-tree { border: 1px solid var(--dsw-alias-border-l1); border-radius: 8px; background: var(--dsw-alias-bg-base); overflow: hidden; }
.tcj-treeHeader {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 10px;
  border-bottom: 1px solid var(--dsw-alias-border-l1);
  font-size: 11px;
  color: var(--dsw-alias-label-tertiary);
}
.tcj-treeLabel { flex: 1; min-width: 0; font-family: var(--ds-font-family-code); }
.tcj-wrapToggle {
  border: 0;
  background: transparent;
  color: var(--dsw-alias-label-tertiary);
  cursor: pointer;
  border-radius: 4px;
  padding: 2px 4px;
}
.tcj-wrapToggle[aria-pressed="true"] { color: var(--dsw-alias-state-business-primary); background: var(--dsw-alias-interactive-bg-hover); }
.tcj-row {
  display: flex;
  align-items: baseline;
  gap: 4px;
  padding: 1px 8px;
  font: 12px/1.6 var(--ds-font-family-code);
  min-width: 0;
}
.tcj-key { color: var(--dsw-alias-json-tree-property); }
.tcj-bracket, .tcj-preview { color: var(--dsw-alias-json-tree-punctuation); }
.tcj-preview {
  border: 0;
  background: transparent;
  padding: 0;
  font: inherit;
  cursor: pointer;
  text-align: left;
  color: var(--dsw-alias-json-tree-icon);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.tcj-preview:hover { color: var(--dsw-alias-json-tree-punctuation); }
.tcj-value { color: var(--dsw-alias-json-tree-number); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.tcj-string { color: var(--dsw-alias-json-tree-string); }
.tcj-value[data-wrap], .tcj-preview[data-wrap] { white-space: pre-wrap; overflow-wrap: anywhere; }
.tcj-expander {
  border: 0;
  background: transparent;
  color: var(--dsw-alias-json-tree-icon);
  cursor: pointer;
  padding: 0 2px 0 0;
  font: inherit;
}
.tcj-chev { display: inline-block; transition: transform 0.15s ease; }
.tcj-rowCopy {
  margin-left: auto;
  flex: none;
  border: 0;
  background: transparent;
  color: var(--dsw-alias-json-tree-icon);
  cursor: pointer;
  border-radius: 4px;
  padding: 0 3px;
  opacity: 0;
}
.tcj-row:hover .tcj-rowCopy, .tcj-rowCopy:focus-visible { opacity: 1; }
.tcj-rowCopy:hover { background: var(--dsw-alias-json-tree-hover); }
.tcj-rowCopy[data-state="copied"] { color: var(--dsw-alias-state-success-primary); opacity: 1; }
.tcj-rowCopy[data-state="failed"] { color: var(--dsw-alias-state-error-primary); opacity: 1; }

/* Attachment gallery */
.tc-images { display: flex; flex-wrap: wrap; gap: 6px; margin: 6px 0; }
.tc-images[data-align="start"] { justify-content: flex-start; }
.tc-images[data-align="center"] { justify-content: center; }
.tc-image {
  display: block;
  max-width: 240px;
  max-height: 240px;
  border-radius: 8px;
  border: 1px solid var(--dsw-alias-border-l1);
  object-fit: contain;
}
.tc-image[data-thumbnail], .tc-images[data-thumbnail] .tc-image { max-width: 120px; max-height: 120px; }
.tc-imageFallback {
  display: inline-flex;
  align-items: center;
  padding: 4px 8px;
  border: 1px dashed var(--dsw-alias-border-l2);
  border-radius: 6px;
  font-size: 11px;
  color: var(--dsw-alias-label-tertiary);
}
`
