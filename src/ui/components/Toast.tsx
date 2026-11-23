import { toast } from '../../app/state';
import './Toast.css';

export function Toast() {
  const current = toast.value;
  if (!current) return null;
  return (
    <div key={current.id} class="toast glass" role="status">
      {current.text}
    </div>
  );
}

export function LiveRegion({ text }: { text: string }) {
  return (
    <div class="sr-only" aria-live="polite" aria-atomic="true">
      {text}
    </div>
  );
}
