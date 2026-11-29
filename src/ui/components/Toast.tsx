import { applyUpdate } from '../../app/offline';
import { toast, updateReady } from '../../app/state';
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

export function UpdateToast() {
  if (!updateReady.value) return null;
  return (
    <div class="toast toast--update glass" role="status">
      Updated, reload for the new version.
      <button type="button" class="chip" onClick={applyUpdate}>
        Reload
      </button>
    </div>
  );
}
