import { ChevronDown, Check } from 'lucide-preact';
import { createPortal } from 'preact/compat';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'preact/hooks';
import './Select.css';

export interface SelectOption<T extends string> {
  value: T;
  label: string;
}

interface Props<T extends string> {
  value: T;
  options: readonly SelectOption<T>[];
  onChange: (value: T) => void;
  id?: string;
  label?: string;
  class?: string;
}

interface Place {
  left?: number;
  right?: number;
  width: number;
  top?: number;
  bottom?: number;
  maxHeight: number;
}

const GAP = 4;
const MARGIN = 8;

export function Select<T extends string>({
  value,
  options,
  onChange,
  id,
  label,
  class: cls,
}: Props<T>) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [place, setPlace] = useState<Place | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const listId = useId();
  const current = options.find((o) => o.value === value) ?? options[0];

  const show = () => {
    setActive(
      Math.max(
        0,
        options.findIndex((o) => o.value === value),
      ),
    );
    setOpen(true);
  };
  const close = (refocus = true) => {
    setOpen(false);
    if (refocus) trigger.current?.focus();
  };
  const pick = (i: number) => {
    const o = options[i];
    if (o && o.value !== value) onChange(o.value);
    close();
  };

  useLayoutEffect(() => {
    if (!open) return;
    const measure = () => {
      const r = trigger.current!.getBoundingClientRect();
      const width = Math.max(r.width, 160);
      const x =
        r.left + r.width / 2 > window.innerWidth / 2
          ? { right: Math.max(MARGIN, window.innerWidth - r.right) }
          : { left: Math.max(MARGIN, r.left) };
      const below = window.innerHeight - r.bottom - GAP - MARGIN;
      const above = r.top - GAP - MARGIN;
      const want = Math.min(options.length * 32 + 8, 280);
      setPlace(
        below >= want || below >= above
          ? { ...x, width, top: r.bottom + GAP, maxHeight: Math.min(want, below) }
          : {
              ...x,
              width,
              bottom: window.innerHeight - r.top + GAP,
              maxHeight: Math.min(want, above),
            },
      );
    };
    measure();
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [open, options.length]);

  useEffect(() => {
    if (!open) return;
    list.current?.focus();
    const away = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!list.current?.contains(t) && !trigger.current?.contains(t)) close(false);
    };
    document.addEventListener('pointerdown', away, true);
    return () => document.removeEventListener('pointerdown', away, true);
  }, [open]);

  useEffect(() => {
    if (open) list.current?.children[active]?.scrollIntoView({ block: 'nearest' });
  }, [open, active, place]);

  const onTriggerKey = (e: KeyboardEvent) => {
    if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
      e.preventDefault();
      show();
    }
  };

  const onListKey = (e: KeyboardEvent) => {
    const last = options.length - 1;
    const keys: Record<string, () => void> = {
      ArrowDown: () => setActive((i) => Math.min(last, i + 1)),
      ArrowUp: () => setActive((i) => Math.max(0, i - 1)),
      Home: () => setActive(0),
      End: () => setActive(last),
      Enter: () => pick(active),
      ' ': () => pick(active),
      Escape: () => close(),
      Tab: () => close(),
    };
    const fn = keys[e.key];
    if (fn) {
      if (e.key !== 'Tab') e.preventDefault();
      e.stopPropagation();
      fn();
      return;
    }
    if (e.key.length === 1) {
      e.stopPropagation();
      const k = e.key.toLowerCase();
      const n = options.length;
      for (let s = 1; s <= n; s++) {
        const i = (active + s) % n;
        if (options[i]!.label.toLowerCase().startsWith(k)) {
          setActive(i);
          break;
        }
      }
    }
  };

  return (
    <>
      <button
        ref={trigger}
        id={id}
        type="button"
        class={`select${cls ? ` ${cls}` : ''}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-label={label ? `${label}: ${current?.label ?? ''}` : undefined}
        onClick={() => (open ? close() : show())}
        onKeyDown={onTriggerKey}
      >
        <span class="select__value">{current?.label}</span>
        <ChevronDown class="select__chev" size={14} aria-hidden="true" />
      </button>
      {open &&
        place &&
        createPortal(
          <ul
            ref={list}
            id={listId}
            class="select__menu"
            role="listbox"
            tabIndex={-1}
            aria-label={label}
            aria-activedescendant={`${listId}-${active}`}
            style={{
              left: place.left === undefined ? undefined : `${place.left}px`,
              right: place.right === undefined ? undefined : `${place.right}px`,
              minWidth: `${place.width}px`,
              top: place.top === undefined ? undefined : `${place.top}px`,
              bottom: place.bottom === undefined ? undefined : `${place.bottom}px`,
              maxHeight: `${place.maxHeight}px`,
            }}
            onKeyDown={onListKey}
          >
            {options.map((o, i) => (
              <li
                key={o.value}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={o.value === value}
                class={i === active ? 'is-active' : undefined}
                onPointerMove={() => setActive(i)}
                onClick={() => pick(i)}
              >
                <span>{o.label}</span>
                {o.value === value && <Check size={14} aria-hidden="true" />}
              </li>
            ))}
          </ul>,
          document.body,
        )}
    </>
  );
}
