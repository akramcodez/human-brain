import { render } from 'preact';
import '@fontsource/caveat/latin-700.css';
import '@fontsource/patrick-hand/latin-400.css';
import '@fontsource/plus-jakarta-sans/latin-400.css';
import '@fontsource/plus-jakarta-sans/latin-600.css';
import '@fontsource/plus-jakarta-sans/latin-700.css';
import '@fontsource/jetbrains-mono/latin-500.css';
import './ui/tokens.css';
import './ui/base.css';
import { installKeyboard } from './app/keyboard';
import { installDisorderDriver } from './app/disorder-state';
import { installNeuronDriver } from './app/neuron-state';
import { installThemeSync, installUrlSync } from './app/sync';
import { App } from './ui/App';

installThemeSync();
installUrlSync();
installKeyboard();
installNeuronDriver();
installDisorderDriver();

const root = document.getElementById('app');
if (root) render(<App />, root);
