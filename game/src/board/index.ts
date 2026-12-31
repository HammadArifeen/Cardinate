import type { BoardApi, BoardOpts } from '../contract/api';
import { Board } from './board';

/** Draws the 5x5 field and the hand tray into `host` and handles all touch input on them. */
export function createBoard(host: HTMLElement, opts: BoardOpts): BoardApi { return wrapBoard(new Board(host, opts)); }

export function wrapBoard(b: Board): BoardApi {
  return {
    setTheme: (world, skin) => b.setTheme(world, skin),
    sync(state) {
      b.player.cancel(); b.tl.clear(); b.input.reset(); b.fx.clear();
      b.latest = state; b.mega = state.mutations.some((m) => m.id === 'megagoo');
      b.hardSync(state.stage);
    },
    play: (events, after) => b.player.play(events, after),
    busy: () => b.player.running,
    setSpeed: (m) => b.player.setSpeed(m),
    setTargeting(mode) { b.input.cancel(); b.input.first = null; b.targeting = mode; b.wake(); },
    setInputEnabled(on) { b.enabled = on; },
    hint: (h) => b.setHint(h),
    snapshot: (size) => b.snapshot(size),
    setReducedMotion(on) { b.calm = on; b.fx.calm = on; b.sim.idle = !on; b.wake(true); },
    destroy: () => b.destroy(),
  };
}
