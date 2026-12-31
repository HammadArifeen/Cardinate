/** Installability and offline play for the hosted web build. Never runs inside the native shell. */
function link(rel: string, href: string, extra: Record<string, string> = {}) {
  if (document.querySelector(`link[rel="${rel}"]`)) return;
  const el = document.createElement('link');
  el.rel = rel; el.href = href;
  for (const k in extra) el.setAttribute(k, extra[k]);
  document.head.append(el);
}

export function installPwa() {
  if (!/^https?:$/.test(location.protocol) || import.meta.env.MODE === 'single') return;
  link('icon', 'favicon.svg', { type: 'image/svg+xml' });
  link('apple-touch-icon', 'apple-touch-icon.png');
  link('manifest', 'manifest.webmanifest');
  if (!import.meta.env.PROD || !('serviceWorker' in navigator) || window.top !== window) return;
  // The bundle's own hashed file name is the version: a new build means a new worker URL and a new cache.
  const version = new URL(import.meta.url).pathname.split('/').pop() ?? 'app';
  const register = () => void navigator.serviceWorker.register(`sw.js?v=${encodeURIComponent(version)}`).catch(() => {});
  if (document.readyState === 'complete') register(); else window.addEventListener('load', register, { once: true });
}
