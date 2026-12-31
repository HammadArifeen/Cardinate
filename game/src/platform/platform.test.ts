import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ProductId } from '../contract/api';

const kv = new Map<string, string>();
const storage = { get: async (k: string) => kv.get(k) ?? null, set: async (k: string, v: string) => { kv.set(k, v); }, remove: async (k: string) => { kv.delete(k); } };
const flush = async () => { for (let i = 0; i < 40; i++) await Promise.resolve(); };

const ad = { on: {} as Record<string, () => void>, show: () => {}, consent: { canRequestAds: true, status: 'OBTAINED', isConsentFormAvailable: false, privacyOptionsRequirementStatus: 'NOT_REQUIRED' } };
vi.mock('@capacitor/core', () => ({ Capacitor: { getPlatform: () => 'android', isNativePlatform: () => true } }));
vi.mock('@capacitor-community/admob', () => ({
  AdmobConsentStatus: { REQUIRED: 'REQUIRED' }, MaxAdContentRating: { General: 'General' },
  RewardAdPluginEvents: { Rewarded: 'rewarded', Dismissed: 'rDismissed', FailedToShow: 'rFail' },
  InterstitialAdPluginEvents: { Dismissed: 'iDismissed', FailedToShow: 'iFail' },
  AdMob: {
    requestConsentInfo: async () => ad.consent, showConsentForm: async () => ad.consent, initialize: async () => {},
    prepareRewardVideoAd: async () => ({ adUnitId: 'r' }), prepareInterstitial: async () => ({ adUnitId: 'i' }),
    addListener: async (n: string, cb: () => void) => { ad.on[n] = cb; return { remove: async () => { delete ad.on[n]; } }; },
    showRewardVideoAd: () => new Promise((ok, no) => { ad.show = () => { if (ad.on.rewarded) ok({}); else no(new Error('x')); }; }),
    showInterstitial: async () => {},
  },
}));
const rc = { tx: [] as { transactionIdentifier: string; productIdentifier: string }[], listener: (_: unknown) => {}, buy: async () => {} };
const info = () => ({ nonSubscriptionTransactions: rc.tx, allPurchasedProductIdentifiers: rc.tx.map((t) => t.productIdentifier) });
vi.mock('@revenuecat/purchases-capacitor', () => ({
  PRODUCT_CATEGORY: { NON_SUBSCRIPTION: 'N' }, PURCHASES_ERROR_CODE: { PURCHASE_CANCELLED_ERROR: '1', PAYMENT_PENDING_ERROR: '20', PRODUCT_ALREADY_PURCHASED_ERROR: '6' },
  Purchases: {
    isConfigured: async () => ({ isConfigured: false }), configure: async () => {},
    getProducts: async () => ({ products: [{ identifier: 'oozle_no_ads', priceString: '3,99 €' }, { identifier: 'oozle_pearls_s', priceString: '1,99 €' }] }),
    addCustomerInfoUpdateListener: async (cb: (i: unknown) => void) => { rc.listener = cb; return ''; },
    getCustomerInfo: async () => ({ customerInfo: info() }), restorePurchases: async () => ({ customerInfo: info() }),
    purchaseStoreProduct: async () => { await rc.buy(); return { customerInfo: info() }; },
  },
}));
vi.mock('./config', async (orig) => ({ ...(await orig<typeof import('./config')>()), REVENUECAT_KEYS: { android: 'key', ios: '' } }));

beforeEach(() => { kv.clear(); rc.tx = []; rc.buy = async () => {}; ad.on = {}; vi.resetModules(); });

describe('links', () => {
  it('reads scheme, query and hash payloads, and hears a doubled launch link once', async () => {
    const l = await import('./lifecycle');
    expect(l.parseLink('oozle://dare?dare=s.12.Bo').get('dare')).toBe('s.12.Bo');
    expect(l.parseLink('https://x.y/?a=1#dare=q').get('dare')).toBe('q');
    expect([...l.parseLink('https://x.y/')]).toEqual([]);
    const heard = vi.fn();
    l.onLaunchParams(heard);
    l.openLink('oozle://dare?dare=1', false);
    l.openLink('oozle://dare?dare=1', true);
    expect(heard).not.toHaveBeenCalled();
    l.openLink('oozle://dare?dare=2', true);
    expect(heard).toHaveBeenCalledTimes(1);
    expect(l.launchParams().get('dare')).toBe('2');
  });
  it('asks the newest back handler first and survives a throwing one', async () => {
    const { Hub } = await import('./guard');
    const h = new Hub<[]>(), first = vi.fn(() => true), silent = vi.spyOn(console, 'error').mockImplementation(() => {});
    h.add(first); h.add(() => { throw new Error('bad'); });
    expect(h.claim()).toBe(true);
    expect(first).toHaveBeenCalled();
    silent.mockRestore();
  });
});

describe('guard', () => {
  it('turns rejections, throws and hangs into the fallback', async () => {
    const { guard } = await import('./guard');
    expect(await guard(async () => { throw new Error(); }, 'f')).toBe('f');
    expect(await guard(() => { throw new Error(); }, 'f')).toBe('f');
    expect(await guard(() => new Promise(() => {}), 'f', 10)).toBe('f');
    expect(await guard(async () => 1, 'f')).toBe(1);
  });
});

describe('ads', () => {
  it('pays only for an earned reward and preloads the next ad', async () => {
    const a = await import('./native-ads');
    expect(await a.showRewarded('revive')).toBe(false);
    await a.start(); await flush();
    expect(a.rewardedReady('revive')).toBe(true);
    let p = a.showRewarded('revive'); await flush();
    ad.on.rewarded(); ad.on.rDismissed();
    expect(await p).toBe(true);
    await flush();
    expect(a.rewardedReady('revive')).toBe(true);
    p = a.showRewarded('revive'); await flush();
    ad.on.rDismissed();
    expect(await p).toBe(false);
  });
  it('loads nothing without consent', async () => {
    ad.consent = { ...ad.consent, canRequestAds: false, privacyOptionsRequirementStatus: 'REQUIRED' };
    const a = await import('./native-ads');
    await a.start(); await flush();
    expect(a.rewardedReady('revive')).toBe(false);
    expect(a.privacyOptionsRequired()).toBe(true);
    ad.consent = { ...ad.consent, canRequestAds: true };
  });
});

describe('store', () => {
  const tx = (id: string, p: string) => ({ transactionIdentifier: id, productIdentifier: p });
  it('uses store prices and grants each purchase once', async () => {
    const s = await import('./native-iap');
    const late: ProductId[] = [];
    s.onLatePurchase((id) => late.push(id));
    expect(s.price('noads')).toBeNull();
    expect(await s.buy('noads')).toBe('failed');
    await s.start(storage);
    expect(s.price('noads')).toBe('3,99 €');
    expect(s.price('pass')).toBeNull();
    rc.buy = async () => { rc.tx = [tx('a', 'oozle_pearls_s')]; rc.listener(info()); };
    expect(await s.buy('pearls_s')).toBe('ok');
    rc.listener(info()); await flush();
    expect(late).toEqual([]);
    rc.buy = async () => { throw { code: '1' }; };
    expect(await s.buy('pearls_s')).toBe('cancelled');
    rc.buy = async () => { throw { code: '2' }; };
    expect(await s.buy('pearls_s')).toBe('failed');
  });
  it('hands over a purchase that finished while the app was dead, even if the game listens late', async () => {
    rc.tx = [tx('z', 'oozle_pearls_s')];
    const s = await import('./native-iap');
    await s.start(storage); await flush();
    const late: ProductId[] = [];
    s.onLatePurchase((id) => late.push(id)); await flush();
    rc.listener(info()); await flush();
    expect(late).toEqual(['pearls_s']);
  });
  it('restores permanent products only', async () => {
    const s = await import('./native-iap');
    await s.start(storage);
    rc.tx = [tx('1', 'oozle_no_ads'), tx('2', 'oozle_pearls_s')];
    const late = vi.fn();
    s.onLatePurchase(late);
    expect(await s.restore()).toEqual(['noads']);
    rc.listener(info()); await flush();
    expect(late).not.toHaveBeenCalled();
  });
});
