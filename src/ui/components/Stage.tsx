import { useEffect, useRef } from 'preact/hooks';
import { stageStatus } from '../../app/state';
import { PlateCaption } from './PlateCaption';
import './Stage.css';

function webglAvailable(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return !!canvas.getContext('webgl2');
  } catch {
    return false;
  }
}

export function Stage({ label }: { label: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const labelsRef = useRef<HTMLDivElement>(null);
  const marksRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const labelHost = labelsRef.current;
    const marksHost = marksRef.current;
    if (!canvas || !labelHost || !marksHost) return;
    if (!webglAvailable()) {
      stageStatus.value = 'unsupported';
      return;
    }
    let disposed = false;
    let dispose: (() => void) | undefined;
    void import('../../render/runtime')
      .then(({ mountStage }) => mountStage(canvas, labelHost, marksHost))
      .then((stage) => {
        if (disposed) stage.dispose();
        else dispose = () => stage.dispose();
      })
      .catch((error: unknown) => {
        console.error(error);
        stageStatus.value = 'error';
      });
    return () => {
      disposed = true;
      dispose?.();
    };
  }, []);

  const status = stageStatus.value;
  return (
    <main class="stage" id="stage" aria-label={label} aria-busy={status === 'loading'}>
      <canvas
        ref={canvasRef}
        class="stage__canvas"
        tabIndex={0}
        aria-label="3D brain. Drag to turn, scroll or pinch to zoom, arrow keys to rotate."
      />
      <div ref={labelsRef} class="stage__labels" aria-hidden="true" />
      <div ref={marksRef} class="stage__marks" />
      <PlateCaption />
      {status === 'loading' && (
        <div class="stage__overlay" aria-hidden="true">
          <div class="stage__ring" />
        </div>
      )}
      {status === 'unsupported' && (
        <div class="stage__overlay">
          <p class="stage__message">
            This atlas needs WebGL 2. Try a recent version of Chrome, Edge, Firefox or Safari.
          </p>
        </div>
      )}
      {status === 'error' && (
        <div class="stage__overlay">
          <p class="stage__message">The 3D model could not be loaded. Reload to try again.</p>
        </div>
      )}
    </main>
  );
}
