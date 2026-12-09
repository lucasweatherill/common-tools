import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { flatten, moveActive, type PaletteIndex, type PaletteItem } from './model';

export interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  index: PaletteIndex;
  /** Recent ids shown before typing. */
  recentIds?: readonly string[];
  /** Called when a result is chosen. The host navigates (router) or runs the action, and records the recent. */
  onSelect: (item: PaletteItem) => void;
  placeholder?: string;
  /** Accessible name of the dialog. */
  label?: string;
}

/**
 * The one palette. Behaviour is fixed (type, Up/Down, Enter, Escape, group headings, "alias" explanation);
 * colour comes from CSS variables with neutral fallbacks, so each product keeps its own brand tokens:
 * --cp-surface, --cp-ink, --cp-muted, --cp-line, --cp-accent-soft.
 * ARIA: combobox input controlling a listbox, aria-activedescendant on the active option, a polite status for screen readers.
 */
export function CommandPalette({ open, onClose, index, recentIds, onSelect, placeholder = 'Jump to…', label = 'Search' }: CommandPaletteProps) {
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  const sections = useMemo(() => index.query(q, recentIds), [index, q, recentIds]);
  const flat = useMemo(() => flatten(sections), [sections]);

  useEffect(() => { if (open) { setQ(''); setActive(0); inputRef.current?.focus(); } }, [open]);
  useEffect(() => { setActive(0); }, [q]);
  if (!open) return null;

  const optionId = (i: number) => `${listId}-${i}`;
  const choose = (i: number) => { const r = flat[i]; if (r) { onSelect(r.item); onClose(); } };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.nativeEvent.isComposing) return;   // an input method is mid-word
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setActive(a => moveActive(a, e.key === 'ArrowDown' ? 1 : -1, flat.length)); }
    else if (e.key === 'Enter') { e.preventDefault(); choose(active); }
    else if (e.key === 'Escape') { e.preventDefault(); onClose(); }
  };

  let position = -1;
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 p-4 pt-[12vh]" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-label={label}
        className="w-full max-w-xl overflow-hidden rounded-lg border border-[var(--cp-line,#d8e4e8)] bg-[var(--cp-surface,#fff)] text-[var(--cp-ink,#0b2545)] shadow-xl">
        <input ref={inputRef} type="text" role="combobox" aria-expanded="true" aria-controls={listId} aria-autocomplete="list"
          aria-activedescendant={flat.length ? optionId(active) : undefined} aria-label={label}
          value={q} onChange={e => setQ(e.target.value)} onKeyDown={onKeyDown} placeholder={placeholder}
          className="w-full border-b border-[var(--cp-line,#d8e4e8)] bg-transparent px-4 py-3 text-base outline-none" />
        <div id={listId} role="listbox" aria-label="Results" className="max-h-[min(360px,45dvh)] overflow-auto">
          {sections.map(s => (
            <div key={s.group} role="group" aria-label={s.group}>
              <div className="px-4 pb-1 pt-2 text-xs font-semibold uppercase tracking-wide text-[var(--cp-muted,#566c7f)]">{s.group}</div>
              {s.results.map(r => {
                const i = ++position;
                return (
                  <div key={s.group + r.item.id} id={optionId(i)} role="option" aria-selected={i === active}
                    onMouseMove={() => setActive(i)} onClick={() => choose(i)}
                    className={'cursor-pointer px-4 py-2 ' + (i === active ? 'bg-[var(--cp-accent-soft,#dff0f2)]' : '')}>
                    <div className="text-sm font-medium">{r.item.label}</div>
                    {(r.matchedOn || r.item.hint) && <div className="text-xs text-[var(--cp-muted,#566c7f)]">{r.matchedOn ? `alias “${r.matchedOn}” · ` : ''}{r.item.hint}</div>}
                  </div>
                );
              })}
            </div>
          ))}
          {q.trim() && flat.length === 0 && <div role="status" className="px-4 py-6 text-center text-sm text-[var(--cp-muted,#566c7f)]">No matches</div>}
        </div>
        <div className="flex justify-between bg-[var(--cp-line,#d8e4e8)]/30 px-4 py-2 text-xs text-[var(--cp-muted,#566c7f)]">
          <span>↑↓ choose · Enter opens · Esc closes</span>
          <span className="sr-only" role="status">{flat.length ? `${active + 1} of ${flat.length}` : ''}</span>
        </div>
      </div>
    </div>
  );
}

/** Ctrl/Cmd+K toggles the palette. Everywhere, the same shortcut. Ignored while an IME is composing. */
export function useCommandPaletteShortcut(toggle: () => void) {
  useEffect(() => {
    const h = (e: globalThis.KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && !e.isComposing) { e.preventDefault(); toggle(); } };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [toggle]);
}
