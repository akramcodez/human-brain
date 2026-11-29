import { X } from 'lucide-preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { toggleHelp } from '../../app/actions';
import {
  QUALITY_CHOICES,
  readQualityChoice,
  writeQualityChoice,
  type QualityChoice,
} from '../../app/quality';
import { helpOpen } from '../../app/state';
import './AnatomyControls.css';
import './Inspector.css';
import './HelpDialog.css';

const GESTURES: Array<[string, string]> = [
  ['Turn the brain', 'Drag, or arrow keys on the canvas'],
  ['Move it', 'Right drag, Shift + drag, or two fingers'],
  ['Zoom', 'Scroll or pinch'],
  ['Select a part', 'Click or tap it'],
  ['Deselect', 'Click empty space or press Esc'],
  ['Reset the view', 'Double-click empty space'],
];

const KEYS: Array<{ title: string; rows: Array<[string, string]> }> = [
  {
    title: 'Everywhere',
    rows: [
      ['1 to 4', 'Switch mode'],
      ['L', 'Labels on or off'],
      ['T', 'Atlas or Night theme'],
      ['P', 'Presenter mode'],
      ['?', 'This help'],
    ],
  },
  {
    title: 'Anatomy',
    rows: [
      ['/', 'List of all structures'],
      ['V', 'Next view'],
    ],
  },
  {
    title: 'Pathways',
    rows: [
      ['Space', 'Play or pause'],
      ['R', 'Restart'],
      ['S', 'Change speed'],
    ],
  },
  {
    title: 'Neuron',
    rows: [
      ['F', 'Fire once'],
      ['Space', 'Fire continuously'],
    ],
  },
  {
    title: 'Disorders',
    rows: [
      ['Space', 'Run the stroke clock or a seizure'],
      ['R', 'Reset the stroke'],
      ['Esc', 'Stop placing lesions'],
    ],
  },
];

const QUALITY_LABELS: Record<QualityChoice, string> = {
  auto: 'Auto',
  high: 'High',
  low: 'Low',
};

type Tab = 'help' | 'credits';

function Quality() {
  const [choice, setChoice] = useState<QualityChoice>(readQualityChoice);
  const [changed, setChanged] = useState(false);
  return (
    <section>
      <h3 class="help__head">Quality</h3>
      <div class="help__row" role="group" aria-label="Rendering quality">
        {QUALITY_CHOICES.map((q) => (
          <button
            key={q}
            type="button"
            class="seg"
            aria-pressed={choice === q}
            onClick={() => {
              setChoice(q);
              writeQualityChoice(q);
              setChanged(true);
            }}
          >
            {QUALITY_LABELS[q]}
          </button>
        ))}
        {changed && (
          <button type="button" class="chip" onClick={() => window.location.reload()}>
            Reload to apply
          </button>
        )}
      </div>
      <p class="help__note">Low turns off ambient occlusion and lowers the resolution.</p>
    </section>
  );
}

function HelpTab() {
  return (
    <>
      <section>
        <h3 class="help__head">Moving around</h3>
        <dl class="help__list">
          {GESTURES.map(([what, how]) => (
            <div key={what}>
              <dt>{what}</dt>
              <dd>{how}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section>
        <h3 class="help__head">Keyboard</h3>
        <div class="help__keys">
          {KEYS.map((group) => (
            <div key={group.title}>
              <h4>{group.title}</h4>
              <dl class="help__list">
                {group.rows.map(([k, what]) => (
                  <div key={k + what}>
                    <dt>
                      <kbd>{k}</kbd>
                    </dt>
                    <dd>{what}</dd>
                  </div>
                ))}
              </dl>
            </div>
          ))}
        </div>
      </section>
      <Quality />
      <p class="help__note">
        This atlas is for learning. It is not medical advice and cannot diagnose anything.
      </p>
    </>
  );
}

function CreditsTab() {
  return (
    <>
      <section>
        <h3 class="help__head">Brain model</h3>
        <p>
          BodyParts3D, (c) The Database Center for Life Science (DBCLS), licensed under CC BY-SA 2.1
          Japan. The model here is simplified and recentred and shared under the same licence. The
          substantia nigra, ventral tegmental area, nucleus accumbens and spinal cord stub are
          simple shapes placed from MNI coordinates.
        </p>
      </section>
      <section>
        <h3 class="help__head">Fibre pathways</h3>
        <p>
          HCP1065 tractography atlas: Yeh FC et al. (2022), Population-based tract-to-region
          connectome of the human brain and its hierarchical topology, Nature Communications 13:
          4933. Licensed under CC BY-SA 4.0. Data were provided in part by the Human Connectome
          Project, WU-Minn Consortium (Principal Investigators: David Van Essen and Kamil Ugurbil;
          1U54MH091657) funded by the 16 NIH Institutes and Centers that support the NIH Blueprint
          for Neuroscience Research, and by the McDonnell Center for Systems Neuroscience at
          Washington University.
        </p>
      </section>
      <section>
        <h3 class="help__head">Fonts and icons</h3>
        <p>Inter under the SIL Open Font License 1.1. Lucide icons under the ISC License.</p>
      </section>
      <section>
        <h3 class="help__head">Science</h3>
        <p>
          Sources for every number are listed in the project's science notes. The models are
          simplified for teaching: Hodgkin-Huxley for the neuron, and small rule based models for
          the disorders.
        </p>
      </section>
    </>
  );
}

export function HelpDialog() {
  const ref = useRef<HTMLDialogElement>(null);
  const [tab, setTab] = useState<Tab>('help');
  const open = helpOpen.value;

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal?.();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      class="help glass"
      aria-labelledby="help-title"
      onClose={() => toggleHelp(false)}
      onClick={(e) => {
        if (e.target === ref.current) toggleHelp(false);
      }}
    >
      <header class="help__top">
        <h2 id="help-title" class="help__title">
          {tab === 'help' ? 'How to use it' : 'Credits'}
        </h2>
        <button type="button" class="icon-button" onClick={() => toggleHelp(false)}>
          <X aria-hidden="true" />
          <span class="sr-only">Close</span>
        </button>
      </header>
      <div class="help__tabs" role="group" aria-label="Section">
        <button
          type="button"
          class="seg"
          aria-pressed={tab === 'help'}
          onClick={() => setTab('help')}
        >
          Help
        </button>
        <button
          type="button"
          class="seg"
          aria-pressed={tab === 'credits'}
          onClick={() => setTab('credits')}
        >
          Credits
        </button>
      </div>
      <div class="help__body">{open && (tab === 'help' ? <HelpTab /> : <CreditsTab />)}</div>
    </dialog>
  );
}
