import type { ComponentChildren, CSSProperties } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { Icon } from '../art';
import type { IconName } from '../contract/api';
import { closeSheet, sheet, tap, toasts, fmt } from './store';

type BtnProps = { children: ComponentChildren; onClick?: () => void; kind?: 'goo' | 'tile' | 'line'; size?: 'sm' | 'big'; wide?: boolean; disabled?: boolean; icon?: IconName; sub?: string; sound?: 'tap' | 'buy' | 'close'; class?: string; label?: string };
export function Btn({ children, onClick, kind = 'goo', size, wide, disabled, icon, sub, sound, class: c = '', label }: BtnProps) {
  return (
    <button type="button" class={`btn ${kind === 'goo' ? '' : kind} ${size ?? ''} ${wide ? 'wide' : ''} ${c}`} disabled={disabled} aria-label={label} onClick={tap(onClick, sound)}>
      {icon && <Icon name={icon} size={size === 'sm' ? 20 : 26} />}
      <span>{children}{sub && <span class="sub">{sub}</span>}</span>
    </button>
  );
}
export function IconBtn({ name, label, onClick, dark, dot, class: c = '' }: { name: IconName; label: string; onClick?: () => void; dark?: boolean; dot?: boolean; class?: string }) {
  return <button type="button" class={`ib ${dark ? 'dark' : ''} ${c}`} aria-label={label} onClick={tap(onClick)}><Icon name={name} size={26} />{dot && <i class="dot" />}</button>;
}
export const Panel = ({ children, class: c = '', style }: { children: ComponentChildren; class?: string; style?: CSSProperties }) => <section class={`panel ${c}`} style={style}>{children}</section>;
export function Bar({ value, max, label, class: c = '' }: { value: number; max: number; label?: string; class?: string }) {
  return <div class={`bar ${c}`} role="progressbar" aria-valuenow={value} aria-valuemax={max}><i style={{ width: `${Math.max(0, Math.min(100, (100 * value) / Math.max(1, max)))}%` }} />{label && <b>{label}</b>}</div>;
}
export const Pill = ({ icon, children, light }: { icon: IconName; children: ComponentChildren; light?: boolean }) => <span class={`pill ${light ? 'light' : ''}`}><Icon name={icon} size={22} />{children}</span>;
export function TopBar({ title, onBack, right }: { title: string; onBack: () => void; right?: ComponentChildren }) {
  return <header class="row g12" style={{ marginBottom: '14px', minHeight: '48px' }}><IconBtn name="back" label="Back" onClick={onBack} /><h1 class="grow" style={{ fontSize: '26px' }}>{title}</h1>{right}</header>;
}
export function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return <button type="button" class="switch" role="switch" aria-checked={on} aria-label={label} onClick={tap(() => onChange(!on))} />;
}
export function Tabs<T extends string>({ value, options, onChange }: { value: T; options: { id: T; label: string }[]; onChange: (v: T) => void }) {
  return <div class="tabs" role="tablist">{options.map((o) => <button type="button" key={o.id} role="tab" aria-selected={o.id === value} onClick={tap(() => onChange(o.id))}>{o.label}</button>)}</div>;
}
/** Number that rolls to its new value. */
export function Count({ value, ms = 500, class: c = '' }: { value: number; ms?: number; class?: string }) {
  const [shown, set] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const a = from.current, t0 = performance.now();
    if (a === value) return;
    let id = 0;
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / ms), v = a + (value - a) * (1 - (1 - k) ** 3);
      from.current = v; set(v);
      if (k < 1) id = requestAnimationFrame(step);
    };
    id = requestAnimationFrame(step);
    return () => cancelAnimationFrame(id);
  }, [value]);
  return <span class={`num ${c}`}>{fmt(shown)}</span>;
}
export function SheetHost() {
  const s = sheet.value;
  // A sheet opened by a long press must survive the finger lifting: only a press that starts on the scrim closes it.
  const pressed = useRef(false);
  if (!s) { pressed.current = false; return null; }
  return <><div class="scrim" onPointerDown={() => { pressed.current = true; }} onClick={() => { if (pressed.current && !s.sticky) closeSheet(); pressed.current = false; }} />{s.modal ? <div class="modal"><div role="dialog" aria-modal="true">{s.body()}</div></div> : <div class="sheet" role="dialog" aria-modal="true">{s.body()}</div>}</>;
}
export const ToastHost = () => <div class="toasts" aria-live="polite">{toasts.value.map((t) => <div class="toast" key={t.id}>{t.icon && <Icon name={t.icon} size={24} />}{t.text}</div>)}</div>;
