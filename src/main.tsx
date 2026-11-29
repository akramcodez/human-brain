import { render } from 'preact';
import './ui/fonts.css';
import './ui/tokens.css';
import './ui/base.css';
import { installKeyboard } from './app/keyboard';
import { restorePanelWidths } from './app/layout';
import { installDisorderDriver } from './app/disorder-state';
import { installNeuronDriver } from './app/neuron-state';
import { registerOffline } from './app/offline';
import { installThemeSync, installUrlSync } from './app/sync';
import { App } from './ui/App';

restorePanelWidths();
installThemeSync();
installUrlSync();
installKeyboard();
installNeuronDriver();
installDisorderDriver();

const root = document.getElementById('app');
if (root) render(<App />, root);

if (import.meta.env.PROD) window.addEventListener('load', () => void registerOffline());
