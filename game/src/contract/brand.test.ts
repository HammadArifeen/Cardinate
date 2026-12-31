import { afterEach, describe, expect, it, vi } from 'vitest';

const load = async (url?: string) => {
  vi.resetModules();
  vi.stubEnv('VITE_SHARE_URL', url);
  return import('./brand');
};
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe('share address', () => {
  it('comes from the build variable', async () => {
    for (const [given, want] of [['https://a.b', 'https://a.b/'], [' https://a.b/x ', 'https://a.b/x/'], ['https://a.b/x/', 'https://a.b/x/'], ['https://a.b/play.html', 'https://a.b/play.html']]) {
      const { BRAND, shareBase } = await load(given);
      expect([BRAND.shareUrl, shareBase(true), shareBase(false)]).toEqual([want, want, want]);
    }
  });
  it('without one, a web page links to itself and an app links nowhere', async () => {
    for (const given of [undefined, '', 'nonsense']) {
      const { BRAND, shareBase } = await load(given);
      expect(BRAND.shareUrl).toBe('');
      vi.stubGlobal('location', { protocol: 'https:', origin: 'https://host.test', pathname: '/oozle/' });
      expect([shareBase(false), shareBase(true)]).toEqual(['https://host.test/oozle/', '']);
      vi.stubGlobal('window', { parent: {} });
      expect(shareBase(false)).toBe('');
      vi.stubGlobal('window', undefined);
      vi.stubGlobal('location', { protocol: 'file:', origin: 'null', pathname: '/x.html' });
      expect(shareBase(false)).toBe('');
    }
  });
});
