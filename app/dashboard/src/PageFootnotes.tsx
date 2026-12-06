import { Fragment, createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';

export type FootnoteLink = {
  label: string;
  href: string;
  publication?: { date: string; label: string };
};
type Note = { id: string; text: string; links?: readonly FootnoteLink[]; reference: HTMLButtonElement };
type NotesContext = {
  notes: Note[];
  register: (note: Note) => void;
  unregister: (id: string) => void;
};
const Context = createContext<NotesContext | null>(null);
function targetFor(element: HTMLElement): HTMLElement {
  return element.closest<HTMLElement>('h1,h2,h3,h4,h5,h6')
    ?? element.closest<HTMLElement>('table')
    ?? element.closest<HTMLElement>('.panel, .dataset-card, section')
    ?? element.parentElement
    ?? element;
}

function flashElement(target: HTMLElement) {
  target.classList.remove('footnote-target-flash');
  void target.offsetWidth;
  target.classList.add('footnote-target-flash');
  window.setTimeout(() => target.classList.remove('footnote-target-flash'), 1700);
}

function afterScrollSettled(callback: () => void) {
  let last = window.scrollY;
  let stable = 0;
  let frames = 0;
  const tick = () => {
    const current = window.scrollY;
    if (Math.abs(current - last) < 1) stable += 1;
    else { stable = 0; last = current; }
    frames += 1;
    if (stable >= 6 || frames > 300) callback();
    else requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

function focusAndScroll(element: HTMLElement | null, flash = false) {
  if (!element) return;
  element.focus({ preventScroll: true });
  const target = flash ? targetFor(element) : element;
  target.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  if (flash) afterScrollSettled(() => flashElement(target));
}

export function PageFootnotes({ children }: { children: ReactNode }) {
  const [notes, setNotes] = useState<Note[]>([]);
  const listId = useId();
  const register = useCallback((note: Note) => {
    setNotes(previous => {
      const existing = previous.find(item => item.id === note.id);
      if (existing?.text === note.text && existing.reference === note.reference && existing.links === note.links) return previous;
      return [...previous.filter(item => item.id !== note.id), note].sort((a, b) =>
        a.reference.compareDocumentPosition(b.reference) & Node.DOCUMENT_POSITION_PRECEDING ? 1 : -1,
      );
    });
  }, []);
  const unregister = useCallback((id: string) => {
    setNotes(previous => previous.some(item => item.id === id) ? previous.filter(item => item.id !== id) : previous);
  }, []);
  const context = useMemo(() => ({ notes, register, unregister }), [notes, register, unregister]);
  return <Context.Provider value={context}>
    {children}
    {notes.length > 0 && <section className="page-footnotes" aria-labelledby={listId}>
      <h2 id={listId}>注释</h2>
      <ol>{notes.map((note, index) => <li key={note.id} id={`note-${note.id}`} tabIndex={-1}>
        <span>{note.text}</span>{' '}
        {!!note.links?.length && <span className="footnote-links">来源链接：{note.links.map((link, linkIndex) => <Fragment key={link.href}>
          {linkIndex > 0 && '、'}<a href={link.href} target="_blank" rel="noopener noreferrer" aria-label={`${link.label}（在新标签页打开）`}>{link.label}</a>
          {link.publication && <>（{link.publication.label} <time dateTime={link.publication.date}>{link.publication.date}</time>）</>}
        </Fragment>)}。{' '}</span>}
        <button type="button" className="footnote-back" aria-label={`返回注释 ${index + 1} 的标题`} onClick={() => focusAndScroll(note.reference, true)}>返回标题</button>
      </li>)}</ol>
    </section>}
  </Context.Provider>;
}

export function FootnoteReference({ text, links, enabled = true }: { text: string; links?: readonly FootnoteLink[]; enabled?: boolean }) {
  const context = useContext(Context);
  const id = useId();
  const reference = useRef<HTMLButtonElement>(null);
  const register = context?.register;
  const unregister = context?.unregister;
  useEffect(() => {
    if (enabled && reference.current) register?.({ id, text, links, reference: reference.current });
    else unregister?.(id);
  }, [id, text, links, enabled, register, unregister]);
  useEffect(() => () => unregister?.(id), [id, unregister]);
  if (!enabled || !context) return null;
  const index = context.notes.findIndex(note => note.id === id);
  return <sup className="footnote-reference"><button type="button" ref={reference}
    aria-label={`查看注释${index >= 0 ? ` ${index + 1}` : ''}`} aria-controls={`note-${id}`}
    onClick={event => { event.stopPropagation(); focusAndScroll(document.getElementById(`note-${id}`)); }}>
    {index >= 0 ? index + 1 : '·'}
  </button></sup>;
}
