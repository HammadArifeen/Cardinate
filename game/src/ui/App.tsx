import { signal } from '@preact/signals';
import { Component, type ComponentChildren, type ComponentType } from 'preact';
import { useEffect } from 'preact/hooks';
import { Oozling } from '../art';
import { meta, stale } from '../meta';
import { platform } from '../platform';
import { Btn, SheetHost, ToastHost } from './kit';
import { abandonRun, parkRun } from './game';
import { go, route, sheet, toast, type Route } from './store';
import { Home } from './home/Home';
import './home/home.css';

type Screens = Partial<Record<Route, ComponentType>>;
/** Home paints first; the other screens arrive in two parcels right after it. */
const screens = signal<Screens>({ home: Home });
const PARCELS = {
  run: () => import('./run').then((m): Screens => ({ play: m.PlayScreen, result: m.ResultScreen })),
  home: () => import('./home').then((m): Screens => ({ setup: m.Setup, daily: m.Daily, collection: m.Collection, skins: m.Skins, pass: m.Pass, quests: m.Quests, settings: m.SettingsScreen, stats: m.Stats })),
};
const coming: Partial<Record<keyof typeof PARCELS, Promise<void>>> = {};
const fetchParcel = (k: keyof typeof PARCELS) => (coming[k] ??= PARCELS[k]().then((s) => { screens.value = { ...screens.value, ...s }; }, (e) => { delete coming[k]; throw e; }));
/** Fetches both ahead of time. A failure here is quiet: opening the screen tries again. */
export const preloadScreens = () => fetchParcel('run').then(() => fetchParcel('home')).catch(() => {});
function Fetching({ at }: { at: Route }) {
  useEffect(() => { fetchParcel(at === 'play' || at === 'result' ? 'run' : 'home').catch(() => { toast('No connection. Try again in a bit', 'info'); if (at === 'play') parkRun(); else go('home'); }); }, [at]);
  return <main class="screen" />;
}

/** Whatever breaks inside a screen, the player keeps a way out. Leaving a broken run bins that run and nothing else. */
class SafetyNet extends Component<{ children: ComponentChildren }, { broken: boolean }> {
  state = { broken: false };
  componentDidCatch(err: unknown) {
    console.error(err);
    platform.track('crash', { route: route.peek(), message: String((err as Error)?.message ?? err).slice(0, 120) });
    sheet.value = null;
    this.setState({ broken: true });
  }
  render() {
    if (!this.state.broken) return this.props.children;
    const at = route.value, inRun = at === 'play' || at === 'result';
    const out = () => {
      if (inRun) { abandonRun(); void meta.flush(); }
      if (at === 'home') { void meta.flush().then(() => location.reload()); return; }
      go('home');
    };
    return (
      <Card mood="sad" title="Something slipped" text={inRun ? 'That run cannot go on, sorry. Everything else you own is safe.' : 'Not your fault. Nothing is lost.'}>
        <Btn wide size="big" onClick={out}>{at === 'home' ? 'Try again' : 'Back to Home'}</Btn>
      </Card>
    );
  }
}
const Card = ({ mood, title, text, children }: { mood: 'sad' | 'sleepy'; title: string; text: string; children: ComponentChildren }) => (
  <main class="screen h-card"><Oozling id="blip" size={200} mood={mood} /><h1>{title}</h1><p>{text}</p>{children}</main>
);

export function App() {
  const at = route.value, Screen = screens.value[at];
  return (
    <div class={`frame ${meta.profile.value.settings.reducedMotion ? 'reduce-motion' : ''}`}>
      {stale.value
        ? <Card mood="sleepy" title="Open somewhere else" text="The game moved to another tab, so this one went to sleep. Nothing is lost."><Btn wide size="big" onClick={() => location.reload()}>Play here</Btn></Card>
        : <SafetyNet key={at}>{Screen ? <Screen /> : <Fetching at={at} />}<SheetHost /></SafetyNet>}
      <ToastHost />
    </div>
  );
}
