import '@fontsource/bagel-fat-one/latin-400.css';
import '@fontsource-variable/gabarito';
import './ui/styles.css';
import { render } from 'preact';
import { App } from './ui/App';
import { boot } from './ui/boot';

void boot().then(() => render(<App />, document.getElementById('app')!));
