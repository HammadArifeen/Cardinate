import { Hub } from './guard';

export const paused = new Hub<[]>();
export const resumed = new Hub<[]>();
export const back = new Hub<[]>();

let active = true;
/** Several sources report the same change; listeners hear it once. */
export function setActive(on: boolean) {
  if (on === active) return;
  active = on;
  (on ? resumed : paused).emit();
}

let params = new URLSearchParams();
let last = { url: '', at: 0 };
const links = new Hub<[URLSearchParams]>();

/** `oozle://dare?dare=…`, `https://…/?dare=…` and `https://…/#dare=…` all carry the same payload. */
export function parseLink(url: string): URLSearchParams {
  const out = new URLSearchParams();
  const at = url.search(/[?#]/);
  if (at < 0) return out;
  for (const part of url.slice(at + 1).split(/[?#]/)) new URLSearchParams(part).forEach((v, k) => out.set(k, v));
  return out;
}
/** The OS may deliver the launch link both as launch URL and as an event. */
export function openLink(url: string, announce: boolean) {
  const now = Date.now();
  if (url === last.url && now - last.at < 5000) return;
  last = { url, at: now };
  params = parseLink(url);
  if (announce) links.emit(params);
}
export const launchParams = () => params;
export const onLaunchParams = (cb: (p: URLSearchParams) => void) => links.add(cb);
