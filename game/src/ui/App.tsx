import { meta } from '../meta';
import { SheetHost, ToastHost } from './kit';
import { route } from './store';
import { PlayScreen, ResultScreen } from './run';
import { Collection, Daily, Home, Pass, Quests, SettingsScreen, Setup, Skins, Stats } from './home';

const SCREENS = { home: Home, setup: Setup, play: PlayScreen, result: ResultScreen, daily: Daily, collection: Collection, skins: Skins, pass: Pass, quests: Quests, settings: SettingsScreen, stats: Stats };

export function App() {
  const Screen = SCREENS[route.value];
  return (
    <div class={`frame ${meta.profile.value.settings.reducedMotion ? 'reduce-motion' : ''}`}>
      <Screen key={route.value} />
      <SheetHost />
      <ToastHost />
    </div>
  );
}
