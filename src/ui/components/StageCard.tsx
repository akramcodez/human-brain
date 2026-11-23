import { activeEvent, currentPathway, schedule } from '../../app/pathway-state';
import { simTime } from '../../app/state';
import { formatMs } from './PathwaysControls';
import './StageCard.css';

export function StageCard() {
  const def = currentPathway.value;
  const event = activeEvent.value;
  const s = schedule.value;
  const stage = event ? def.stages.find((st) => st.id === event.stage) : undefined;
  const now = simTime.value;
  return (
    <aside class="stage-card glass" aria-live="polite" aria-label={`${def.name} pathway`}>
      <p class="stage-card__kicker">{def.name}</p>
      {stage && event && now > 0 ? (
        <>
          <h2 class="stage-card__title">{stage.label}</h2>
          <p class="stage-card__time">
            {formatMs(event.start)} to {formatMs(event.end)}
            <span> of {formatMs(s.total)}</span>
          </p>
          <p class="stage-card__body">{stage.body}</p>
        </>
      ) : (
        <>
          <h2 class="stage-card__title">{def.verb}</h2>
          <p class="stage-card__body">{def.summary}</p>
          <p class="stage-card__hint">Press play. Times are real, the playback is slowed down.</p>
        </>
      )}
      {def.note && <p class="stage-card__note">{def.note}</p>}
      <ol class="stage-card__steps">
        {s.events.map((e) => (
          <li
            key={e.stage}
            class={now >= e.end ? 'is-done' : now >= e.start && now > 0 ? 'is-live' : undefined}
          >
            <span>{e.label}</span>
            <span class="stage-card__ms">{formatMs(e.start)}</span>
          </li>
        ))}
      </ol>
    </aside>
  );
}
