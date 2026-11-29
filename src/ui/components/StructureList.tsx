import { X } from 'lucide-preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { selectPart, toggleList } from '../../app/actions';
import { partIds, selected } from '../../app/state';
import { displayName, matchesQuery, structureFor } from '../../content/structures';
import './StructureList.css';

export function StructureList({ autoFocus, closable }: { autoFocus: boolean; closable: boolean }) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (autoFocus) inputRef.current?.focus();
  }, [autoFocus]);
  const ids = partIds.value
    .filter((id) => {
      const entry = structureFor(id);
      return entry ? matchesQuery(entry, query) : query === '';
    })
    .sort((a, b) => displayName(a).localeCompare(displayName(b)));
  return (
    <section class="structure-list" aria-label="Index of structures">
      <header class="structure-list__head">
        <h2 class="structure-list__title">Index of structures</h2>
        {closable && (
          <button
            type="button"
            class="icon-button"
            title="Close (Esc)"
            onClick={() => toggleList(false)}
          >
            <X aria-hidden="true" />
            <span class="sr-only">Close list</span>
          </button>
        )}
      </header>
      <input
        ref={inputRef}
        class="structure-list__search"
        type="search"
        placeholder="Search by name or role"
        aria-label="Search structures"
        value={query}
        onInput={(e) => setQuery(e.currentTarget.value)}
      />
      {partIds.value.length === 0 ? (
        <p class="structure-list__empty">The model is still loading.</p>
      ) : ids.length === 0 ? (
        <p class="structure-list__empty">No structure matches.</p>
      ) : (
        <ul class="structure-list__items">
          {ids.map((id) => (
            <li key={id}>
              <button
                type="button"
                class="structure-list__item"
                aria-current={selected.value === id}
                onClick={() => selectPart(id)}
              >
                <span>{displayName(id)}</span>
                <small>{structureFor(id)?.tag}</small>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
