import { X } from 'lucide-preact';
import { selectPart } from '../../app/actions';
import { partIds, selected, studyOpen } from '../../app/state';
import { partForContent } from '../../content/resolve';
import { SOURCES, STRUCTURES, displayName, structureFor } from '../../content/structures';
import './Inspector.css';

const PATHWAY_NAMES: Record<string, string> = {
  see: 'Seeing',
  move: 'Moving',
  feel: 'Feeling touch',
  hear: 'Hearing',
  speak: 'Speaking',
  remember: 'Remembering',
  fear: 'Fear',
  reward: 'Reward',
  reflex: 'Reflex',
};

export function Inspector() {
  const id = selected.value;
  if (!id) return null;
  const entry = structureFor(id);
  const ids = partIds.value;
  const study = studyOpen.value;
  return (
    <section class="inspector" aria-label={`About ${displayName(id)}`}>
      <header class="inspector__head">
        <div>
          <h2 class="inspector__name">{displayName(id)}</h2>
          {entry && <p class="inspector__tag">{entry.tag}</p>}
        </div>
        <button
          type="button"
          class="icon-button"
          title="Close (Esc)"
          onClick={() => selectPart(null)}
        >
          <X aria-hidden="true" />
          <span class="sr-only">Close</span>
        </button>
      </header>
      {entry && (
        <>
          <div class="inspector__tabs" role="tablist">
            <button
              type="button"
              role="tab"
              class="seg"
              aria-selected={!study}
              aria-pressed={!study}
              onClick={() => (studyOpen.value = false)}
            >
              About
            </button>
            <button
              type="button"
              role="tab"
              class="seg"
              aria-selected={study}
              aria-pressed={study}
              onClick={() => (studyOpen.value = true)}
            >
              Study
            </button>
          </div>
          {!study ? (
            <div class="inspector__body" role="tabpanel">
              <p>{entry.body}</p>
              {entry.metric && (
                <p class="inspector__metric">
                  <strong>{entry.metric.value}</strong> {entry.metric.label}
                  <span class="inspector__source" title={SOURCES[entry.metric.source]}>
                    [{entry.metric.source}]
                  </span>
                </p>
              )}
              {entry.connects && entry.connects.length > 0 && (
                <div class="inspector__connects">
                  <h3>Connects to</h3>
                  <ul>
                    {entry.connects.map((cid) => {
                      const target = partForContent(cid, id, ids);
                      const name = STRUCTURES[cid]?.name ?? cid;
                      return (
                        <li key={cid}>
                          <button
                            type="button"
                            class="chip"
                            disabled={!target}
                            onClick={() => target && selectPart(target)}
                          >
                            {name}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </div>
          ) : (
            <div class="inspector__body" role="tabpanel">
              {entry.examTrap ? (
                <p class="inspector__trap">
                  <strong>Common mistake:</strong> {entry.examTrap}
                </p>
              ) : (
                <p>No common mistake noted for this structure.</p>
              )}
              {entry.pathways && entry.pathways.length > 0 && (
                <p>Part of: {entry.pathways.map((p) => PATHWAY_NAMES[p] ?? p).join(', ')}</p>
              )}
              {entry.metric && (
                <p class="inspector__source-line">
                  Source: {SOURCES[entry.metric.source] ?? entry.metric.source}
                </p>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}
