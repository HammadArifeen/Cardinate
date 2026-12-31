/** A phone left lying on the table: after a while without a touch every drawing holds still, so the screen costs next to nothing.
    <html> carries the class `oz-rest` meanwhile; other endless CSS animations can listen for it too. */
export const REST_AFTER = 20_000;

export function watchRest(target: Pick<EventTarget, 'addEventListener'>, list: Pick<DOMTokenList, 'add' | 'remove'>) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const awake = () => {
    clearTimeout(timer);
    list.remove('oz-rest');
    timer = setTimeout(() => list.add('oz-rest'), REST_AFTER);
  };
  for (const type of ['pointerdown', 'pointerup', 'keydown', 'wheel', 'visibilitychange']) target.addEventListener(type, awake, { capture: true, passive: true });
  awake();
}
if (typeof document !== 'undefined') watchRest(document, document.documentElement.classList);
