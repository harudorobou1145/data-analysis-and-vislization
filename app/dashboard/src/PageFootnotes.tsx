import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';

type Note = { id: string; text: string; reference: HTMLButtonElement };
type NotesContext = {
  notes: Note[];
  register: (note: Note) => void;
  unregister: (id: string) => void;
};
const Context = createContext<NotesContext | null>(null);
function focusAndScroll(element: HTMLElement | null) {
  element?.focus({ preventScroll: true });
  element?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
}

export function PageFootnotes({ children }: { children: ReactNode }) {
  const [notes, setNotes] = useState<Note[]>([]);
  const listId = useId();
  const register = useCallback((note: Note) => {
    setNotes(previous => {
      const existing = previous.find(item => item.id === note.id);
      if (existing?.text === note.text && existing.reference === note.reference) return previous;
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
        <button type="button" className="footnote-back" aria-label={`返回注释 ${index + 1} 的标题`} onClick={() => focusAndScroll(note.reference)}>返回标题</button>
      </li>)}</ol>
    </section>}
  </Context.Provider>;
}

export function FootnoteReference({ text, enabled = true }: { text: string; enabled?: boolean }) {
  const context = useContext(Context);
  const id = useId();
  const reference = useRef<HTMLButtonElement>(null);
  const register = context?.register;
  const unregister = context?.unregister;
  useEffect(() => {
    if (enabled && reference.current) register?.({ id, text, reference: reference.current });
    else unregister?.(id);
  }, [id, text, enabled, register, unregister]);
  useEffect(() => () => unregister?.(id), [id, unregister]);
  if (!enabled || !context) return null;
  const index = context.notes.findIndex(note => note.id === id);
  return <sup className="footnote-reference"><button type="button" ref={reference}
    aria-label={`查看注释${index >= 0 ? ` ${index + 1}` : ''}`} aria-controls={`note-${id}`}
    onClick={event => { event.stopPropagation(); focusAndScroll(document.getElementById(`note-${id}`)); }}>
    {index >= 0 ? index + 1 : '·'}
  </button></sup>;
}
