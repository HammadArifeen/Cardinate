import { effect, untracked } from '@preact/signals';
import { useEffect, useRef } from 'preact/hooks';
import type { GameEvent } from '../../contract/types';
import { lastEvent } from '../game';

/** Runs `fn` for every game event as it plays (not for whatever happened before mounting). */
export function useGameEvent(fn: (ev: GameEvent) => void) {
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => {
    let armed = false;
    return effect(() => {
      const ev = lastEvent.value;
      if (!armed) { armed = true; return; }
      if (ev) untracked(() => ref.current(ev));
    });
  }, []);
}
