import type { ComponentChildren } from 'preact';
import './Capsule.css';

export function Capsule({ label, children }: { label: string; children: ComponentChildren }) {
  return (
    <section class="capsule glass" aria-label={label}>
      {children}
    </section>
  );
}
