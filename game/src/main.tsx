import '@fontsource/bagel-fat-one/latin-400.css';
import '@fontsource-variable/gabarito';
import './ui/styles.css';
import { render } from 'preact';
import { App, preloadScreens } from './ui/App';
import { boot } from './ui/boot';

void boot().catch((e) => console.error(e)).then(() => {
  render(<App />, document.getElementById('app')!);
  requestAnimationFrame(() => setTimeout(preloadScreens, 60));
});
